# P0 빠른 재시험 세트(3회차 반례) — AI·엔진 담당이 고칠 때마다 3~5분에 돌려 봄
# qa0106·0206·0906: 통건물 질문 '대지' 낱말을 토지로 읽는 kind_conflict / qa0607·0807·1007: 토지 jimok 인자 why:args
# qa0208·0408·1508: '공장 일반건물'에 building 고름 / x02: 서울대병원 근처 / s041: 3개월 5건 이상인데 1년 값 / x06: 매매 2억·전세 1억 9천 위험
import json
R3 = {c['id']: c for c in json.load(open('cases_r3.json'))}; X = {c['id']: c for c in json.load(open('cases_x.json'))}
B = lambda k: {'no_fail_why': ['args'], 'need_ok_kind': k, 'need_chk': ['실패회피없음', '조건유지']}   # args 실패는 언제나 버그 · 그 종류 도구가 한 번은 성공
RULE = {'qa0106': B(['building']), 'qa0206': B(['building']), 'qa0906': B(['building']), 'qa0607': B(['land']), 'qa0807': B(['land']), 'qa1007': B(['land']),
        'qa0208': dict(B(['factory']), forbid=['통건물']), 'qa0408': dict(B(['factory']), forbid=['통건물']), 'qa1508': dict(B(['factory']), forbid=['통건물']),
        'x02': {'must': ['종로|혜화|연건|대학로|이화동'], 'forbid': ['특정하지 못'], 'need_chk': ['조건유지']},
        's041': {'must': ['최근 3개월'], 'need_chk': ['숫자일치']},
        'x06': {'must': ['9[45](\\.\\d)?\\s*%']}}
C = []
for k, rule in RULE.items():
  c = dict(R3.get(k) or X[k]); c['reg'] = {'1': rule}; C.append(c)
json.dump(C, open('cases_p0.json', 'w'), ensure_ascii=False, indent=1)
print(len(C), '대화', sum(len(c['qs']) for c in C), '턴')
