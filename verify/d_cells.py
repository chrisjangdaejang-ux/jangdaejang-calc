"""고친 엔진(ENGINE_DIR)의 실제 함수로 지도 칸을 만듦 — 원자료 대신 공개 거래 줄(tx)을 넣음(같은 신고 자료, 동은 읍·면까지). 폴더/cells_g.json"""
import json, os, sys
sys.path.insert(0, os.path.join(os.environ['ENGINE_DIR'], 'scripts')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import period_stats as PS, pmap as P, rent_site as RS
from d_answer import get
T = sys.argv[1]; M = json.load(open(os.path.join(T, 'meta.json'), encoding='utf-8')); CUR = {}
def rows_of(kind):
    """빌라는 리까지 있는 공개 빌라 자료로 원자료 줄 모양을 만듦(읍·면 값은 tx 로 만든 정답과 견줘져 서로 다른 두 자료의 대조가 됨), 나머지는 tx 줄"""
    X = CUR['X'][kind] or {}
    if kind == 'villa': return X.get('L'), [[r[0], r[1], '', '', r[2] or 1, None, None, r[3], 0, ''] for r in CUR['vs']]
    if kind == 'vrent': return X.get('L'), [[r[0], r[1], '', '', r[2], None, r[3], r[4], r[5]] for r in CUR['vr']]
    return X.get('L'), [list(r) for r in X.get('rows', [])]


PS.recent_rows = lambda kind, data, g, **k: rows_of(kind)
PS.national_last = lambda kind, data, today=None: M['E'].get(kind)
d1 = lambda d: str(d).split(' ')[0]
for g in M['codes']:
    CUR.update(json.load(open(os.path.join(T, g + '.json'), encoding='utf-8'))); N = {}; o, v, d = (get(f'pmap/{k}/{g}.json') for k in 'ovd')
    spr, sq = P._offi_sale('x', g)
    if o or sq:
        o = o or {'b': [], 'hm': '', 'to': ''}
        for r in o['b'] + o.get('nx', []): r[:] = (r + [None] * 11)[:11] + [sq.get(P.offi_key(d1(r[0]), r[1], r[2]))]
        if spr: o['spr'] = spr
        N['offi'] = o
    for t, doc, sk, rk in (('villa', v, 'villa', 'vrent'), ('house', d, 'house', 'hrent')):
        pr, q = P._kind_period(sk, 'x', g, lambda S: S.villa_dong if sk == 'villa' else S.house_dong)
        rp, rq = P._rent_rows(rk, 'x', g, (lambda r: (r[1],)) if t == 'villa' else (lambda r: (r[1], (r[1], RS.d_bin(r[3])))))
        doc = doc or {'dn': [], 'to': M['E'][sk][:6]}; have = {r[0] for r in doc['dn']}
        for n in sorted((set(q) | {k for k in rq if isinstance(k, str)}) - have): doc['dn'].append([n, 127, 37, None, 0 if t == 'villa' else [], None])
        for r in doc['dn']:
            if t == 'villa': r[:] = (r + [None] * 8)[:8] + [q.get(r[0]), rq.get(r[0])]
            else: r[:] = (r + [None] * 6)[:6] + [q.get(r[0]), rq.get(r[0])]
        if pr: doc['pr'] = pr
        if rp: doc['rpr'] = rp
        N[t] = doc
    json.dump(N, open(os.path.join(T, 'cells_' + g + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
