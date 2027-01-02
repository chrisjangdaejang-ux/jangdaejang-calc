"""기대 목록을 검사 코드와 따로 세어 '안 본 것'을 찾음 — 검사 목록 자체에서 빠진 것이 있으면 합격할 수 없게(엔진 verify_scope.py 와 같은 방식).
검사기(d_check.js)·정답(d_answer.py)의 목록을 쓰지 않고 공개 파일에서 바로 셈. 기대 = 시군구(법정동 목록) × 종류 × 거래 × 검사 × 대상(평형·건물·동 이름)
실행: python3 d_scope.py 폴더 결과.json → 결과에 scope 를 적음. 끝 코드 0 빠짐없음 · 2 안 본 것이 있음 · 3 안 본 것은 없지만 못 받은 공개 파일이 있음"""
import json, os, re, sys, time, urllib.error, urllib.request
from collections import defaultdict
PUB = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/'; T, OUT = sys.argv[1], sys.argv[2]; LACK = []
TX12 = ('apt', 'rent', 'offi', 'orent', 'villa', 'vrent', 'house', 'hrent', 'comm', 'bldg', 'indu', 'land')


def pub(f):
    """공개 파일(D_FULL 이 이미 받아 둔 것이 있으면 그 파일) — 404 는 None, 통신 실패는 멈춤"""
    p = os.path.join(T, 'out', f)
    if os.path.isfile(p):
        with open(p, encoding='utf-8') as h: return json.load(h)
    for i in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(PUB + f, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
        except (OSError, ValueError): pass
        time.sleep(1 + i)
    raise SystemExit('기대 목록: 못 받음 ' + f)


one = lambda s: ' '.join(str(s or '').split()); head = lambda d: one(d).split(' ')[0]
lot = lambda j: '-'.join(x.lstrip('0') or '0' for x in re.sub(r'-0*$', '', str(j or '').strip()).split('-')) if str(j or '').strip() else ''
SC = {}


def score(IX, g):
    s = next((s['id'] for s in IX['sido'] if s['name'] == (IX['sgg'].get(g) or {}).get('sido')), None)
    if s and s not in SC:
        d = SC[s] = defaultdict(set)
        for u in (pub(s + '.json') or {}).get('units') or []: d[u[0]].add('|'.join([u[1], str(u[8]), u[2], u[3]]))
    return SC[s][g] if s else set()


def expect(g, IX):
    """{'종류|거래|검사': {대상 이름…}}"""
    E = defaultdict(set); E['apt|all|지역 이름표'] = {g}
    for k in TX12: E[k + '|all|거래 파일'] = {g}
    p = pub(f'price/{g}.json')
    if p is None: LACK.append([g, 'price'])
    A = {'|'.join([u[1], str(u[8]), u[2], u[3]]) for u in (p or {}).get('units') or []}
    for c in ('sale|내 집 대표값', 'sale|지도 대표값', 'jeonse|전세가율·갭', 'wolse|월세 수익률'): E['apt|' + c] = A
    E['apt|sale|예산 리포트·갈아타기 대표값'] = score(IX, g)
    E['offi|sale|지도 대표값'] = {head(u['d']) + '|' + (lot(u.get('j')) or '#' + one(u.get('n'))) for u in (pub(f'offi/{g}.json') or {}).get('units') or [] if u.get('d')}
    v, h, r = pub(f'villa/{g}.json') or {}, pub(f'villa/h/{g}.json') or {}, pub(f'rent/v/{g}.json') or {}
    V = {one(b.get('d')) for b in v.get('b') or []} | {one(k) for k in h.get('ds') or {}} | {one(u[0]) for u in r.get('units') or []}
    hs, rd = pub(f'house/{g}.json') or {}, pub(f'rent/d/{g}.json') or {}
    H = {one(k) for k in hs.get('e') or {}} | {one(u[0]) for u in rd.get('units') or []}
    for t, N in (('villa', V - {''}), ('house', H - {''})):
        for d in ('sale', 'jeonse', 'wolse'):
            E[f'{t}|{d}|지도 대표값'] = {x for x in N if ' ' not in x}; E[f'{t}|{d}|리 단위 대표값'] = {x for x in N if ' ' in x}
    for d, c in (('jeonse', '전세가율·갭'), ('wolse', '월세 수익률')): E[f'house|{d}|{c}'] = {x for x in H if x and ' ' not in x}
    return E


if __name__ == '__main__':
    M = json.load(open(os.path.join(T, 'meta.json'), encoding='utf-8')); IX = pub('index.json'); S = json.load(open(os.path.join(T, 'seen.json'), encoding='utf-8'))
    allg = sorted(str(c) for c in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'bjd.json'), encoding='utf-8'))['g']); want = os.environ.get('D_CODES', '').split() or allg
    n, lost, ex = defaultdict(lambda: [0, 0]), [], []
    for g in want:
        for c, K in expect(g, IX).items():
            q = {one(x) for x in S.get(c, {}).get(g, [])}; miss = {k for k in K if one(k) not in q}; n[c][0] += len(K); n[c][1] += len(miss)
            if miss: lost.append([g, c, len(miss)]); ex.append([g, c, sorted(miss)[0]])
    print('기대 목록(따로 셈): 시군구', len(want)); [print(' ', c, '| 기대', a, '· 안 봄', b) for c, (a, b) in sorted(n.items())]
    bad = sum(b for _, b in n.values()); print('안 봄 합계', bad, '· 못 받은 공개 파일', len(LACK), LACK[:5]); [print('   예:', *x) for x in ex[:12]]
    R = json.load(open(OUT, encoding='utf-8')); R['scope'] = {'n': {c: a for c, (a, _) in n.items()}, 'unseen': {c: b for c, (_, b) in n.items()}, 'sgg': len(want), 'lack': LACK, 'lost': lost}
    json.dump(R, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False); sys.exit(2 if bad else 3 if LACK else 0)
