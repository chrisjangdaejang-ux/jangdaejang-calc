import json, re, sys, collections
R = json.load(open(sys.argv[1]))
PAT = [('elsewhere', '지역\\(구·동\\)이나 주소를 함께 적어'), ('wrong_region', '안양시 동안구까지는'), ('fuzzy_apt', '이름이 가장 비슷한'), ('cannot', '아직 제가 바로 계산하지 못해|가장 가까운 것을 골라'),
       ('redev_topic', '구역이 지금 어느 단계'), ('ask_region', '어느 지역|구나 동 이름|시·군·구나 동'), ('loading', '^답을 준비하고|질문 이해하는 중$')]
TW = {'아파트': '아파트', '빌라': '빌라|연립|다세대', '오피스텔': '오피스텔', '원룸투룸': '원룸|투룸|월세', '단독다가구': '단독|다가구', '상가': '상가', '통건물': '건물|통건물',
      '공장창고': '공장|창고', '토지': '토지|땅|지목', '분양권': '분양권|입주권', '재개발': '재개발|정비|구역'}
out = collections.defaultdict(collections.Counter); rows = []
for r in R:
    g, reg, t = r['id'].split('|')
    for i, tu in enumerate(r['turns']):
        a = tu['a']; cls = None
        for k, p in PAT:
            if re.search(p, a): cls = k; break
        if not cls:
            money = re.search(r'\d[\d,]*\s*(억|만\s*원|만원)', a)
            typed = re.search(TW[t], a)
            if i == 0 and t != '아파트' and re.search(r'단지.*(시세|거래)', a[:80]) and not typed: cls = 'wrong_type'
            elif (money or (t == '재개발' and re.search(r'정비구역 [\d,]+곳', a))) and typed: cls = 'ok'
            elif re.search(r'신고된 것이 없|자료가 없|거래가 없', a): cls = 'ok_none'
            elif not a.strip(): cls = 'empty'
            else: cls = 'other'
        out[t][cls] += 1
        rows.append({'id': r['id'], 'turn': i, 'q': tu['q'], 'cls': cls, 'a': a[:300]})
json.dump(rows, open(sys.argv[2], 'w'), ensure_ascii=False, indent=0)
tot = collections.Counter(x['cls'] for x in rows)
print('전체', sum(tot.values()), dict(tot))
for t, c in out.items(): print(t, dict(c))
