"""지도의 시·도·구·동 요약(pmap/sum)을 공개 거래 파일(tx)에서 따로 센 정답과 견줌 — 엔진·화면의 계산 함수를 빌려 쓰지 않음
실행: python3 d_sum.py 폴더(D_KEEP 으로 남긴 것) → 조합(단계 × 종류 × 거래 × 평형)마다 같음·다름·없음. 끝 코드 0 모두 같음 · 1 다름 있음"""
import json, os, statistics as st, sys
from collections import Counter, defaultdict
from d_answer import up
T = sys.argv[1]; M = json.load(open(os.path.join(T, 'meta.json'), encoding='utf-8')); S = os.path.join(T, 'out', 'pmap', 'sum')
K = {'a': ('apt', 'rent'), 'o': ('offi', 'orent'), 'v': ('villa', 'vrent'), 'd': ('house', 'hrent')}
AR = {'house': 4, 'hrent': 3}; AM = {'apt': 6, 'offi': 6, 'villa': 7, 'house': 7}; P = 400 / 121; R, bad = Counter(), []
def answer(k, g):
    """{(동, 거래, 평형): [n3, n12, 값3, 값12, 보증금3, 보증금12]} — 동은 읍·면까지(공개 거래 파일이 그만큼만 실음)"""
    o = {}
    for kind, dl in ((K[k][0], 's'), (K[k][1], 'jw')):
        X = D0['X'][kind]; B = defaultdict(list)
        for r in (X or {}).get('rows', []):
            a = r[AR.get(kind, 4)]
            if not a: continue
            z = 's' if a < 60 else 'm' if a <= 85 else 'l'
            if dl == 's': w = ('s', r[AM[kind]] / a * P, 0) if r[AM[kind]] else None
            else:
                i = 4 if kind == 'hrent' else 6; w = None if r[i + 2] != 0 else ('w', r[i + 1], r[i]) if r[i + 1] > 0 else ('j', r[i] / a * P, 0) if r[i] > 0 else None
            if w:
                for d in ('', r[1]):
                    for q in ('', z): B[(d, w[0], q)].append((str(r[0]), w[1], w[2]))
        for y, L in B.items():
            q = [t for t in L if t[0] >= X['a3']]; md = lambda Q, i: up(st.median(t[i] for t in Q)) if Q else None
            o[y] = [len(q), len(L), md(q, 1), md(L, 1)] + ([md(q, 2), md(L, 2)] if y[1] == 'w' else [])
    return o
IDX = json.load(open(os.path.join(S, 'index.json'), encoding='utf-8'))
for g in M['codes']:
    D0 = json.load(open(os.path.join(T, g + '.json'), encoding='utf-8')); D = json.load(open(os.path.join(S, g + '.json'), encoding='utf-8'))
    for k in K:
        A = answer(k, g); got = {}
        for d, c in [('', IDX['g'].get(g, {}).get('c', {}))] + list(D['d'].items()):
            for kd, z in c.items():
                if kd[0] == k and ' ' not in d: got.update({(d, kd[1], q): v for q, v in z.items()})
        for y in set(A) | set(got):
            lab = ('구' if not y[0] else '동', k, y[1], y[2] or '전체'); a, b = A.get(y), got.get(y)
            r = '같음' if a == b else '정답에만' if b is None else '파일에만' if a is None else '값 다름'; R[lab + (r,)] += 1
            if a != b and len(bad) < 400: bad.append([g, lab, r, a, b])
T2 = defaultdict(Counter)
for (lv, k, d, z, r), n in R.items(): T2[(lv, k, d, z)][r] += n
for x in sorted(T2): print(*x, dict(T2[x]))
print('합계', dict(Counter({r: sum(n for q, n in R.items() if q[4] == r) for r in {q[4] for q in R}})))
json.dump(bad, open(os.path.join(T, 'sum_bad.json'), 'w', encoding='utf-8'), ensure_ascii=False)
if not sum(R.values()) or any(not any(q[1] == k for q in R) for k in K): print('견준 칸이 없는 종류가 있음'); sys.exit(2)
sys.exit(1 if bad else 0)
