# 채점: 메뉴 바로가기·못 알아들음 종료 / 단지 인식 / 그 단지 숫자 답 / 자료 없음 밝힘 / 다른 단지·뉴스로 샘
import json, re, sys, collections
convs=json.load(open(sys.argv[1])); res={r['id']:r for r in json.load(open(sys.argv[2]))}
def nz(s):
    s=re.sub(r'\([^)]*\)','',str(s)); s=re.sub(r'[\s\-·.,]','',s).lower(); return s.replace('e편한세상','이편한세상').replace('레미안','래미안')
D=re.compile(r'\d')
T=collections.defaultdict(collections.Counter); cp=0; fails=[]
for c in convs:
    ok_all=True
    for j,t in enumerate(c['turns']):
        r=res.get(f"{c['id']}-{j}"); msgs=r['msgs'] if r else []
        num=any(m.get('card') and m['sid']!='' and (any(D.search(str(v)) for k,v in m['card']['nums']) or any(D.search(' '.join(map(str,x))) for x in m['card']['ex2']) or D.search(m['card']['head'] or '')) for m in msgs) or any(m.get('hy') and (m['hy']['tbl'] or m['hy']['nums']) for m in msgs)
        menu=any(m['t'].startswith('이 화면이 도움이') or m.get('menu') or m['miss'] for m in msgs)
        ask=any(m['quick'] for m in msgs)
        txt=' '.join((m['t'] or '')+' '+((m.get('card') or {}).get('head') or '')+' '+' '.join(m['quick'])+' '+(m['dj'] or '') for m in msgs)
        if t['ty']=='danji':
            rec=nz(t['apt']) in nz(txt)
            honest=any(m.get('card') and m['sid'] and nz(t['apt']) in nz(m['card']['head']) for m in msgs)
            ok=rec and (num or honest or ask) and not menu
        elif t['ty']=='news': ok=any(m['sid']=='topic_news' for m in msgs)
        else: ok=(num or (ask and t['ty']=='region')) and not menu
        if r and r.get('to'): ok=False
        T[t['ty']]['n']+=1; T[t['ty']]['ok']+=ok; T['all']['n']+=1; T['all']['ok']+=ok; T['all']['menu']+=menu
        if not ok: ok_all=False; fails.append((c['id'],j,t['q'],[(m['sid'],((m.get('card') or {}).get('head') or m['t'])[:70]) for m in msgs][:2]))
    cp+=ok_all
print(f"30턴 대화 {len(convs)}개 · 전부 통과 {cp}개({cp/len(convs)*100:.0f}%) · 발화 {T['all']['n']} 통과 {T['all']['ok']/T['all']['n']*100:.1f}% · 메뉴카드 종료 {T['all']['menu']}")
for k,v in T.items():
    if k!='all': print(f"  {k}: {v['ok']}/{v['n']} ({v['ok']/v['n']*100:.1f}%)")
if len(sys.argv)>3: json.dump(fails,open(sys.argv[3],'w'),ensure_ascii=False,indent=0)
