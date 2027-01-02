"""지도의 시·도·구·동 요약(pmap/sum)을 공개 거래 파일(tx)에서 따로 센 정답과 견줌 — 엔진·화면의 계산 함수를 빌려 쓰지 않음
실행: python3 d_sum.py 폴더(D_KEEP 으로 남긴 것) → 조합(단계 × 종류 × 거래 × 평형)마다 같음·다름·없음. 끝 코드 0 모두 같음 · 1 다름 있음"""
import json, os, statistics as st, sys
from collections import Counter, defaultdict
from d_answer import back, up
T = sys.argv[1]; M = json.load(open(os.path.join(T, 'meta.json'), encoding='utf-8')); S = os.path.join(T, 'out', 'pmap', 'sum')
if not os.path.isdir(S): print('요약 파일 폴더가 없음'); sys.exit(2)
K = {'a': ('apt', 'rent'), 'o': ('offi', 'orent'), 'v': ('villa', 'vrent'), 'd': ('house', 'hrent')}
AR = {'house': 4, 'hrent': 3}; AM = {'apt': 6, 'offi': 6, 'villa': 7, 'house': 7}; P = 400 / 121; R, bad = Counter(), []
def count(kind, dl, X):
    """{(동, 거래, 평형): [n3, n12, 값3, 값12, 보증금3, 보증금12]} — 동은 읍·면까지(공개 거래 파일이 그만큼만 실음)"""
    o = {}
    if 1:
        B = defaultdict(list)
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


def answer(k, g):
    o = {}
    for kind, dl in ((K[k][0], 's'), (K[k][1], 'jw')): o.update(count(kind, dl, D0['X'].get(kind)))
    return o
IDX = json.load(open(os.path.join(S, 'index.json'), encoding='utf-8')); LACK, POOL, SD = [], defaultdict(lambda: defaultdict(list)), {}
IXP = json.load(open(os.path.join(T, 'out', 'index.json'), encoding='utf-8')); sid = {x['name']: x['id'] for x in IXP['sido']}; LAST = M['E']
def pr_of(X): return [X['end'], X['a3'], back(X['end'], 12)]
def add(lv, k, d, z, r, n=1): R[(lv, k, d, z, r)] += n
for g in M['codes']:
    D0 = json.load(open(os.path.join(T, g + '.json'), encoding='utf-8')); f = os.path.join(S, g + '.json'); D = json.load(open(f, encoding='utf-8')) if os.path.isfile(f) else {'d': {}, 'pr': {}}
    sd = sid.get((IXP['sgg'].get(g) or M['sgg'].get(g) or {}).get('sido')); SD.setdefault(sd, []).append(g)
    for k in K:
        gone = [z for z in K[k] if z in (D0.get('stale') or {}) or (D0['X'].get(z) is None and z not in D0.get('absent', []))]
        if gone: LACK.append([g, k, gone]); add('구', k, '-', '전체', '확인 못 함'); POOL[sd][k] = None
        if len(gone) == 2: continue
        okd = {d for z, d in zip(K[k], ('s', 'jw')) if z not in gone for d in d}
        A = {y: v for y, v in answer(k, g).items() if y[1] in okd}; got = {}
        for d, c in [('', IDX['g'].get(g, {}).get('c', {}))] + list(D['d'].items()):
            for kd, z in c.items():
                if kd[0] == k and kd[1] in okd and ' ' not in d: got.update({(d, kd[1], q): v for q, v in z.items()})
        for y in set(A) | set(got):
            lab = ('구' if not y[0] else '동', k, y[1], y[2] or '전체'); a, b = A.get(y), got.get(y)
            r = '같음' if a == b else '정답에만' if b is None else '파일에만' if a is None else '값 다름'; add(*lab, r)
            if a != b and len(bad) < 400: bad.append([g, lab, r, a, b])
        for z, dl in zip(K[k], ('s', 'jw')):      # 기간: 구 요약과 동 파일이 적은 [끝, 3개월 전, 1년 전]
            X = D0['X'].get(z)
            if z in gone or not X: continue
            for d in dl:
                if (('', d, '') in A) and not (IDX['g'].get(g, {}).get('pr', {}).get(k + d) == D['pr'].get(k + d) == pr_of(X)): add('기간', k, d, '전체', '값 다름'); bad.append([g, k + d, '기간', pr_of(X), IDX['g'].get(g, {}).get('pr', {}).get(k + d)])
            if POOL[sd][k] is not None: POOL[sd][k].append((z, dl, X))
for sd, P0 in POOL.items():      # 시·도: 그 시·도 모든 구의 줄을 한데 모아 다시 셈. 한 곳이라도 못 본 종류는 확인 못 함
    for k, L in P0.items():
        full = not sd is None and set(SD[sd]) >= {c for c, x in IXP['sgg'].items() if sid.get(x['sido']) == sd}
        if L is None or not full: add('시·도', k, '-', '전체', '확인 못 함'); continue
        for z in K[k]:
            Q = [x for x in L if x[0] == z]
            if not Q: continue
            top = max(x[2]['L'] for x in Q); e = top if top >= back(max(top, LAST[z]), 3) else max(top, LAST[z]); a12 = back(e, 12)
            X = {'end': e, 'a3': back(e, 3), 'rows': [r for x in Q for r in x[2].get('old', []) + x[2]['rows'] if a12 <= str(r[0]) <= e]}; A = {y: v for y, v in count(z, Q[0][1], X).items() if not y[0]}; I = IDX['s'].get(sd, {})
            for y, a in A.items():
                b = ((I.get('c') or {}).get(k + y[1]) or {}).get(y[2]); r = '같음' if a == b and (I.get('pr') or {}).get(k + y[1]) == pr_of(X) else '값 다름'; add('시·도', k, y[1], y[2] or '전체', r)
                if r != '같음': bad.append([sd, k + y[1] + y[2], r, a, b])
T2 = defaultdict(Counter)
for (lv, k, d, z, r), n in R.items(): T2[(lv, k, d)][r] += n
for x in sorted(T2): print(*x, dict(T2[x]))
tot = Counter(); [tot.update({q[4]: n}) for q, n in R.items()]; print('합계', dict(tot), '· 확인 못 한 시군구×종류', len(LACK)); json.dump({'bad': bad, 'lack': LACK}, open(os.path.join(T, 'sum_bad.json'), 'w', encoding='utf-8'), ensure_ascii=False)
if not tot['같음'] or any(not any(q[1] == k and q[2] == d and q[4] == '같음' for q in R) for k in K for d in 'sjw'): print('견준 칸이 없는 종류·거래가 있음'); sys.exit(2)
sys.exit(1 if bad else 3 if LACK or tot['확인 못 함'] else 0)
