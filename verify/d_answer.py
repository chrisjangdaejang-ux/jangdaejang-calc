"""D 몫 정답 — 공개 거래(tx, 국토교통부 신고·해제 제외)와 공개 시세·전월세 개별 계약에서 따로 셈. 화면·엔진의 계산 함수를 빌려 쓰지 않음.
규칙: 끝 날 = 그 시군구·종류의 마지막 계약일(전국 끝에서 3개월 넘게 오래됐으면 전국 끝) · 3개월 5건부터 3개월, 아니면 1년 · 금액 가운데값 · 전월세는 신규 계약만
실행: python3 d_answer.py 폴더 [시군구 …] → 폴더/g.json(시군구마다) · 폴더/meta.json"""
import calendar, datetime, gzip, hashlib, json, os, re, statistics as st, sys, time, urllib.error, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
PUB = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/'; TXB = 'https://jipyebo-ai.chrisjangdaejang.workers.dev/'
MD, NOTE = {}, []


# 운영 서버(workers.dev)는 비서톡도 쓰는 곳이라 시험으로 부르지 않음(1/2 하루 한도를 시험이 다 씀).
# 연도 거래 파일은 D_TX 폴더의 사본(tx/<종류>/<구>/<연도>.json.gz)에서만 읽고, 사본에 없거나 판이 다르면 그 종류는 확인 못 함. D_LIVE=1 일 때만 부르고 부른 횟수를 적음
COPY, LIVE, CALLS = os.environ.get('D_TX', ''), os.environ.get('D_LIVE') == '1', Counter()


class NoCopy(Exception): pass


def get(f, base=PUB, none=True):
    if base == TXB and not LIVE:
        p = os.path.join(COPY, f.split('?')[0]) if COPY else ''
        if not p or not os.path.isfile(p): raise NoCopy('사본 없음: ' + f.split('?')[0])
        b = open(p, 'rb').read(); MD[f.split('?')[0]] = hashlib.md5(b).hexdigest()
        return json.loads(gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b)
    CALLS[base] += 1
    for i in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(base + f, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
            MD[f.split('?')[0]] = hashlib.md5(b).hexdigest()      # 받은 파일마다 지문 — 결과의 판 표시는 이것만 모아 만듦(다시 받아 본 횟수와 상관없게)
            if b[:2] == b'\x1f\x8b': b = gzip.decompress(b)
            return json.loads(b)
        except urllib.error.HTTPError as e:
            if e.code == 404 and none: return None
        except (OSError, ValueError): pass
        time.sleep(1 + i)
    raise SystemExit('못 받음: ' + f)


def back(d, m):
    y, mo, da = int(d[:4]), int(d[4:6]), int(d[6:]); Y, M = divmod(y * 12 + mo - 1 - m, 12); L = calendar.monthrange(Y, M + 1)[1]
    if da == calendar.monthrange(y, mo)[1]: da = L
    return (datetime.date(Y, M + 1, min(da, L)) + datetime.timedelta(1)).strftime('%Y%m%d')


jb = lambda x: re.sub(r'^0+(?=\d)', '', re.sub(r'-0*$', '', str(x or '').strip()))
eom = lambda ym: ym + str(calendar.monthrange(int(ym[:4]), int(ym[4:]))[1])
up = lambda v: int(v + .5) if v >= 0 else -int(-v + .5)
MONEY = {'offi': (6,), 'villa': (7,), 'house': (7,), 'orent': (6, 7), 'vrent': (6, 7), 'rent': (6, 7), 'hrent': (4, 5), 'comm': (8,), 'bldg': (8,), 'indu': (8,), 'land': (6,), 'apt': (6,)}; _F = {}


def NF(k):
    """종류마다 공개 거래 줄의 칸 수(공개 색인이 적은 칸 이름)"""
    if not _F: _F.update({a: len(b.get('f') or []) for a, b in get('tx/index.json')['kinds'].items()})
    return _F[k]


AREA = {'apt': 4, 'rent': 4, 'offi': 4, 'orent': 4, 'villa': 4, 'vrent': 4, 'house': 4, 'hrent': 3, 'comm': 5, 'bldg': 5, 'indu': 5, 'land': 5}
KS = ('apt', 'rent', 'offi', 'orent', 'villa', 'vrent', 'house', 'hrent', 'comm', 'bldg', 'indu', 'land')


def tx(k, g, E):
    """공개가 막 바뀌는 중이면 색인과 연도 파일이 잠깐 어긋남 → 색인부터 두 번 더 받아 봄"""
    for i in range(3):
        try: return tx1(k, g, E)
        except NoCopy as e: NOTE.append([k, g, 1, str(e)]); return None
        except Mismatch as e:
            if not LIVE: NOTE.append([k, g, 1, str(e)]); return None      # 사본은 다시 읽어도 같음
            if i == 2: NOTE.append([k, g, 1, str(e)]); return None      # 이 종류만 확인 못 함 — 다른 종류는 계속 봄
            time.sleep(20)


class Mismatch(Exception): pass


def tx1(k, g, E):
    ix = get(f'tx/{k}/{g}.json?t={int(time.time())}')
    if not ix or not ix.get('to'): NOTE.append([k, g, 0, '거래 파일 없음']); return None
    L = str(ix['to']); end = L if L >= back(E, 3) else E; a12 = back(end, 12); R = []
    lo = min(a12, back(back(E, 3), 12)) if end != L else a12      # 마지막 거래가 오래된 곳은 기간 끝이 전국 마지막 날이라, 끝이 더 이른 시·도 기간의 앞부분 줄이 빠짐 → 그만큼 더 받아 old 로 남김(시·도 합계에만 씀)
    if str(ix.get('k')) != k or str(ix.get('g')) != g: raise SystemExit(f'다른 종류·지역의 색인: {k} {g}')
    Y, YD, RAW = (ix.get(z) or {} for z in ('y', 'yd', 'raw')); top = ''
    if not Y.get(L[:4]): raise SystemExit(f'마지막 계약일 {L} 의 연도 건수가 색인에 없음: {k} {g}')
    for y in range(int(lo[:4]), int(end[:4]) + 1):
        n = Y.get(str(y))
        if not n:
            if RAW.get(str(y)) and (YD.get(str(y)) or [0, 0, None])[2] != RAW[str(y)]: raise Mismatch(f'원자료 {RAW[str(y)]}건이 있는데 공개 줄이 없고, 모두 해제라는 근거도 없음: {k} {g} {y}')
            continue
        sl = ((YD.get(str(y)) or []) + [''] * 6)[5]; yf = f'tx/{k}/{g}/{y}{"-" + sl if isinstance(sl, str) and sl else ""}.json.gz'      # 여섯째 칸 글자 = 저장 자리(<연도>-b …, engine #647)
        j = get(f'{yf}?t={int(time.time())}', TXB if ix.get('at') == 'r2' else PUB, False)
        if (YD.get(str(y)) or ['', ''])[1] != MD[yf]: raise Mismatch(f'연도 파일이 색인이 가리키는 판이 아님(옛 판): {k} {g} {y} 색인 {n}건, 받은 것 {len(j.get("r") or [])}건')
        if str(j.get('k')) != k or str(j.get('g')) != g or str(j.get('y')) != str(y) or len(j.get('r') or []) != n: raise Mismatch(f"연도 파일이 색인과 다름: {k} {g} {y} (색인 {n}건, 받은 것 {j.get('k')} {j.get('g')} {j.get('y')} {len(j.get('r') or [])}건)")
        for r in j['r']:      # 줄 하나하나: 칸 수가 색인의 칸 이름 수와 같고, 달력에 있는 날짜이고, 금액·보증금이 음수가 아님
            if not isinstance(r, list) or len(r) != NF(k): raise SystemExit(f'칸 수가 다른 줄: {k} {g} {y} ({len(r) if isinstance(r, list) else 0}칸, 약속 {NF(k)}칸)')
            try: datetime.datetime.strptime(str(r[0]), '%Y%m%d')
            except ValueError: raise SystemExit(f'달력에 없는 날짜: {k} {g} {y} {r[0]}')
            if not (isinstance(r[0], int) and len(str(r[0])) == 8) and not re.fullmatch(r'\d{8}', str(r[0])): raise SystemExit(f'8자리가 아닌 날짜: {k} {g} {y} {r[0]}')
            if any(type(r[c]) not in (int, float) or not 0 <= r[c] < 1e9 for c in MONEY[k]): raise SystemExit(f'금액이 아닌 값: {k} {g} {y} {r[0]}')
            if len(r) > AREA[k] and r[AREA[k]] is not None and (type(r[AREA[k]]) not in (int, float) or not 0 <= r[AREA[k]] < 1e9): raise SystemExit(f'면적이 아닌 값: {k} {g} {y} {r[0]}')
            if str(r[0]) > L: raise SystemExit(f'색인의 마지막 날보다 늦은 계약: {k} {g} {y} {r[0]} > {L}')
        top = max([top] + [str(r[0]) for r in j['r']])
        if any(str(r[0])[:4] != str(y) for r in j['r']): raise SystemExit(f'다른 해의 계약이 섞임: {k} {g} {y}')
        R += j['r']
    if a12 <= L and top != L: raise Mismatch(f'색인의 마지막 계약일 {L} 이 실제 마지막 줄 {top} 과 다름: {k} {g}')
    return {'L': L, 'end': end, 'a3': back(end, 3), 'rows': [r for r in R if a12 <= str(r[0]) <= end], 'old': [r for r in R if lo <= str(r[0]) < a12]}


def rep(X, key, val, ok=lambda r: True):
    G = defaultdict(list)
    for r in (X or {}).get('rows', []):
        if ok(r) and val(r)[0] and val(r)[0] > 0: G[key(r)].append((str(r[0]), val(r)))
    o = {}
    for k, L in G.items():
        q = [v for d, v in L if d >= X['a3']]; m = 3 if len(q) >= 5 else 12; q = q if m == 3 else [v for _, v in L]
        o[k] = [up(st.median(v[i] for v in q)) for i in range(len(q[0]))] + [m, len(q)]
    return o


def pairs(S, Q, to):
    """[갭, 수익률] — S (날짜, 금액, 전용), Q (날짜, 보증금, 월세, 전용) 신규 계약. 못 내면 '까닭' 글자"""
    a3, a12, out = back(to, 3), back(to, 12), []; S = [z for z in S if z[1] and z[1] > 0 and z[2] and z[2] > 0]; Q = [z for z in Q if z[3] and z[3] > 0 and z[1] >= 0 and z[2] >= 0]
    for X in ([z for z in Q if z[2] == 0 and z[1] > 0], [z for z in Q if z[2] > 0]):
        s, x = ([z for z in Y if a3 <= z[0] <= to] for Y in (S, X)); m = 3
        if len(s) < 5 or len(x) < 5: s, x = ([z for z in Y if a12 <= z[0] <= to] for Y in (S, X)); m = 12
        if not s or not x: out.append('1년 안 매매나 신규 계약 없음'); continue
        sa, xa = st.median(z[2] for z in s), st.median(z[3] for z in x)
        if abs(round(sa, 2) - round(xa, 2)) > max(3, round(sa, 2) * .06): out.append('매매와 전월세의 크기가 다름'); continue
        a, b = up(st.median(z[1] for z in s)), up(st.median(z[1] for z in x))
        if len(out) == 0: out.append([m, a - b, b / a])
        else: out.append([m, None, st.median(z[2] for z in x) * 12 / (a - b)] if a > b else '보증금이 매매가 이상')
    return out


def one(g, E):
    with ThreadPoolExecutor(8) as T:
        F = {k: T.submit(tx, k, g, E[k]) for k in KS}; D = {k: T.submit(get, f) for k, f in {'p': f'price/{g}.json', 'rc': f'price_recent/{g}.json', 'r': f'rent/{g}.json'}.items()}
        X = {k: v.result() for k, v in F.items()}; p, rc, rt = (D[k].result() for k in ('p', 'rc', 'r'))
    A = {}; bk = lambda r: '|'.join([str(r[1]), jb(r[2]) or '#' + str(r[3]).strip()]); dong = lambda r: r[1]; new = lambda r: r[-1] == 0
    A['offi sale'] = rep(X['offi'], bk, lambda r: [r[6]], lambda r: (r[4] or 0) > 0)
    A['villa sale'] = rep(X['villa'], dong, lambda r: [r[7]], lambda r: (r[4] or 0) > 0); A['house sale'] = rep(X['house'], dong, lambda r: [r[7]])
    for t, k, i in (('villa', 'vrent', 6), ('house', 'hrent', 4)):
        A[t + ' jeonse'] = rep(X[k], dong, lambda r: [r[i]], lambda r: new(r) and r[i + 1] == 0 and r[i] > 0)
        A[t + ' wolse'] = rep(X[k], dong, lambda r: [r[i + 1], r[i]], lambda r: new(r) and r[i + 1] > 0)
    # 리 줄(빌라): 공개 거래 파일(tx)은 읍·면까지라, 리와 지번이 함께 실린 공개 빌라 자료(villa/h ta 매매 전체 · rent/v 개별 계약)에서 셈
    vh, rv = get(f'villa/h/{g}.json') or {}, get(f'rent/v/{g}.json') or {}; nd = lambda s: ' '.join(str(s or '').split()); RI = {}
    vs = [[int(str(t[0])[:8]), nd(k.split('|')[0]), t[1], t[3]] for k, L in (vh.get('ta') or {}).items() for t in L or [] if isinstance(t, list) and len(t) > 3 and t[3]]
    vr = [[int(t[0]), nd(u[0]), t[1], t[3] or 0, t[4] or 0, t[5]] for u in rv.get('units') or [] for t in u[10] or []]
    for t, k, R, v, ok in (('sale', 'villa', vs, lambda r: [r[3]], lambda r: True), ('jeonse', 'vrent', vr, lambda r: [r[3]], lambda r: r[5] == 0 and r[4] == 0 and r[3] > 0), ('wolse', 'vrent', vr, lambda r: [r[4], r[3]], lambda r: r[5] == 0 and r[4] > 0)):
        if X[k]: RI[t] = {a: b for a, b in rep(dict(X[k], rows=[r for r in R if back(X[k]['end'], 12) <= str(r[0]) <= X[k]['end']]), dong, v, ok).items() if ' ' in a}
    n = {k: len({r[1] for r in (X[k] or {}).get('rows', [])}) for k in ('comm', 'bldg', 'indu', 'land')}
    apt = []; to = ''
    if p:
        rc = rc or {}; U = rc.get('u') or {}; cut = max(eom(str(p['months'][-1])), eom(str(rc['to'])) if rc.get('to') else ''); L = str(rc.get('last') or '')
        for u in p['units']:
            for t in u[11] or []: L = max(L, str(t[0]))
        e = str(rc.get('E') or cut); to = L if L >= back(max(L, e), 3) else max(L, e); R = defaultdict(list)
        for u in (rt or {}).get('units') or []: R[(u[0], u[1], u[2], str(u[3]))] += u[10] or []
        for u in p['units']:
            S = [(str(t[0]), t[3], t[1]) for t in u[11] or []] + [(str(t[0]), t[3], t[1]) for t in U.get(f'{u[1]}|{u[8]}|{u[2]}', []) if t[6] != 1 and t[5] == u[3] and str(t[0]) > cut]
            Q = [(str(t[0]), t[3], t[4], t[1]) for t in R[(u[1], u[2], u[3], str(u[8]))] if t[5] == 0]
            s, y = ([z[1] for z in S if back(to, m) <= z[0] <= to and z[2] and z[2] > 0] for m in (3, 12)); s, y = [z for z in s if z and z > 0], [z for z in y if z and z > 0]; v = [up(st.median(s)), 3, len(s)] if len(s) >= 5 else [up(st.median(y)), 12, len(y)] if y else None
            apt.append([[u[1], str(u[8]), u[2], u[3]], v] + pairs(S, Q, to))
    return {'g': g, 'A': A, 'apt': apt, 'to': to, 'n': n, 'X': X, 'ri': RI, 'vs': vs, 'vr': vr}


if __name__ == '__main__':
    T, want = sys.argv[1], sys.argv[2:]; IX = get('index.json'); K = get('tx/index.json')['kinds']; codes = want or sorted(set(IX['sgg']) | {str(c) for c in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'bjd.json'), encoding='utf-8'))['g']})      # 분모 = 법정동 목록의 시군구 256곳(공개 색인에서 빠진 영양군·옹진군도 대상)
    bad = [c for c in codes if c not in IX['sgg']]; near = {c[:2]: v for c, v in IX['sgg'].items()}   # 색인에 이름이 없는 시군구: 같은 앞 두 자리의 시·도로
    skip = []
    for c in codes:
        NOTE.clear()
        try: o = one(c, {k: K[k]['last'] for k in KS})
        except SystemExit as e: skip.append([c, str(e)]); print('확인 못 함', c, e, file=sys.stderr); continue      # 한 곳 때문에 전국이 멈추지 않게 — 끝 코드와 결과에 확인 못 한 곳으로 남음
        o['absent'] = sorted({z[0] for z in NOTE if z[3] == '거래 파일 없음'}); o['stale'] = {z[0]: z[3] for z in NOTE if z[2] == 1}; json.dump(o, open(os.path.join(T, c + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    codes = [c for c in codes if c not in {z[0] for z in skip}]
    print(f"받은 횟수: 공개 자료(github.io) {CALLS[PUB]}번 · 운영 서버 {CALLS[TXB]}번", file=sys.stderr)
    if not codes: raise SystemExit('확인한 시군구가 없음')
    json.dump({'asof': IX['updated'], 'codes': codes, 'skip': skip, 'noname': bad, 'sgg': {c: IX['sgg'].get(c) or {'sido': (near.get(c[:2]) or {}).get('sido', '')} for c in codes}, 'E': {k: K[k]['last'] for k in KS}, 'raw_sha': hashlib.sha1('\n'.join(f'{a} {b}' for a, b in sorted(MD.items())).encode()).hexdigest()[:12], 'files': len(MD), 'pub_sha': hashlib.sha1(json.dumps(IX, sort_keys=True).encode()).hexdigest()[:12]}, open(os.path.join(T, 'meta.json'), 'w', encoding='utf-8'), ensure_ascii=False)
