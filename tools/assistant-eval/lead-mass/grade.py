# 채점: 메뉴 바로가기·못 알아들음 종료 / 단지 인식 / 그 단지 숫자 답 / 자료 없음 밝힘 / 다른 단지·뉴스로 샘
import json, re, sys, collections
items={x['id']:x for x in json.load(open(sys.argv[1]))}
res=json.load(open(sys.argv[2]))
def nz(s): 
    s=re.sub(r'\([^)]*\)','',str(s)); s=re.sub(r'[\s\-·.,]','',s).lower()
    return s.replace('e편한세상','이편한세상').replace('레미안','래미안')
D=re.compile(r'\d')
def grade(it,msgs):
    tgt=nz(it['apt']); honest=False; rec=False; wrong=''; num=False; ask=False; menu=False; miss=False
    for m in msgs:
        c=m.get('card'); txt=' '.join([m['t'], c['head'] if c else '', ' '.join(m['quick']), ' '.join(m['links'])])
        if m['dj']:
            if nz(m['dj'])==tgt or tgt in nz(m['dj']) or nz(m['dj']) in tgt: rec=True
            elif not wrong: wrong=m['dj']
        if tgt and tgt in nz(txt): rec=True
        if c and (any(D.search(str(v)) for k,v in c['nums']) or any(D.search(' '.join(map(str,r))) for r in c['ex2']) ) and m['sid']!='topic_news' or (m.get('hy') and (m['hy']['tbl'] or m['hy']['nums'])): num=True
        if m['quick']: ask=True
        if m['t'].startswith('이 화면이 도움이') or m.get('menu'): menu=True
        if c and m['sid'] and m['sid']!='topic_news' and tgt in nz(c['head']): honest=True
        if m['miss']: miss=True
        if m['sid']=='topic_news' and it['ty']!='news': wrong=wrong or '(뉴스 카드)'
    if wrong and rec: wrong=''
    end='num' if num and rec else 'nodata' if honest and rec else 'ask' if ask and not num else 'menu' if (menu or miss) else 'num_wrong' if num else 'other'
    return dict(rec=rec,num=num and rec,ans=(num or honest) and rec,wrong=wrong,end=end,menu=(menu or miss) and not num)
S=collections.Counter(); T=collections.defaultdict(collections.Counter); bad=[]
for r in res:
    it=items.get(r['id'].rsplit('-',0)[0]) or items.get(r['id'])
    if not it: continue
    g=grade(it,r['msgs']); S['n']+=1; ty=it['ty']; T[ty]['n']+=1
    for k in ('rec','num','ans','menu'):
        if g[k]: S[k]+=1; T[ty][k]+=1
    if g['wrong']: S['wrong']+=1; T[ty]['wrong']+=1
    S['end_'+g['end']]+=1
    if r.get('to'): S['timeout']+=1
    if not g['ans']: bad.append((it['q'],it['apt'],g['end'],g['wrong'],[ (m['sid'],(m['card'] or {}).get('head','') or m['t'][:60]) for m in r['msgs']][:2]))
n=S['n']; pc=lambda k: f"{S[k]/n*100:.1f}%"
print(f"문항 {n} · 단지 인식 {pc('rec')} · 숫자 답(그 단지) {pc('num')} · 답함(숫자 또는 자료 없음 밝힘) {pc('ans')} · 메뉴카드/못알아들음 종료 {pc('menu')} · 다른 단지·뉴스로 샘 {pc('wrong')} · 끝 종류 {dict((k,v) for k,v in S.items() if k.startswith('end_'))} · 시간초과 {S['timeout']}")
for ty,c in T.items(): print(f"  {ty}: n={c['n']} 인식 {c['rec']/c['n']*100:.1f}% 숫자 {c['num']/c['n']*100:.1f}% 메뉴 {c['menu']/c['n']*100:.1f}% 샘 {c['wrong']/c['n']*100:.1f}%")
if len(sys.argv)>3: json.dump(bad,open(sys.argv[3],'w'),ensure_ascii=False,indent=0)
