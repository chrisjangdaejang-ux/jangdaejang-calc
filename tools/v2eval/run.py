import asyncio, json, sys, time, re
from playwright.async_api import async_playwright
UA='Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
CASES=json.load(open(sys.argv[1])); OUTF=sys.argv[2]
import os as _os
# 원문(답·서버 응답)은 실제 지번이 섞이니 저장소 안에 쓰지 않아요 — 저장소 안 경로면 V2EVAL_OUT(기본 ~/v2eval-out)으로 옮겨 씀
def _inrepo(p):
  d=_os.path.dirname(_os.path.abspath(p))
  while d and d!='/':
    if _os.path.exists(_os.path.join(d,'.git')): return True
    d=_os.path.dirname(d)
  return False
if _inrepo(OUTF):
  _od=_os.environ.get('V2EVAL_OUT',_os.path.expanduser('~/v2eval-out')); _os.makedirs(_od,exist_ok=True)
  OUTF=_os.path.join(_od,_os.path.basename(OUTF)); print('원문은 저장소 밖에 저장:',OUTF,flush=True)
PAR=int(sys.argv[3]) if len(sys.argv)>3 else 4
ONLY=set(sys.argv[4].split(',')) if len(sys.argv)>4 and sys.argv[4] else None
import os
V=os.environ.get('V2','1')
URL='https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/?v2='+V
LOCAL=os.environ.get('LOCAL','')   # 예: LOCAL=$PWD/../.. — 화면 스크립트만 작업 폴더 것으로(서버 지시문은 운영 그대로)
ROWS="()=>[...document.querySelectorAll('.gch-log > *')].map(e=>({c:e.className,t:e.innerText,links:[...e.querySelectorAll('a[href]')].map(a=>[a.innerText.trim(),a.getAttribute('href')]).slice(0,30),btns:[...e.querySelectorAll('button')].map(b=>[b.innerText.trim(),b.dataset.qv||b.dataset.plan||b.dataset.open||'']).slice(0,30)}))"   # 3회차: 답 끝 바로가기(링크 주소)·이어 묻기 단추도 저장(대화 품질 판정)
BUSY=['확인하고 있어요','계산 중','계산하고 있어요','기다려 주세요','찾고 있어요','생각 중','살펴보고','불러오는 중']
async def turn(pg, q, reqs):
  n0=len(await pg.evaluate(ROWS)); r0=len(reqs)
  await pg.evaluate("()=>{window.JDJ_LAST_TRACE='__none__'}")
  await pg.fill('#gcIn', q); t0=time.time()
  await pg.press('#gcIn','Enter')
  last=None; stable=0
  while time.time()-t0<150:
    await pg.wait_for_timeout(1000)
    rows=await pg.evaluate(ROWS); s=json.dumps(rows[n0:],ensure_ascii=False)
    busy=any(k in s for k in BUSY)
    if s==last and not busy and len(rows)>n0+1: stable+=1
    else: stable=0
    last=s
    if stable>=4: break
  rows=await pg.evaluate(ROWS)
  tr=await pg.evaluate("()=>window.JDJ_LAST_TRACE")
  rq=reqs[r0:]
  return {'q':q,'sec':round(time.time()-t0-4,1),'rows':rows[n0:],'trace':tr,
          'n_v2':sum(1 for x in rq if x['v2']),'n_legacy':sum(1 for x in rq if not x['v2']),'bodies':[x['b'] for x in rq]}
async def one(b, c, out, sem):
  async with sem:
    ctx=await b.new_context(viewport={'width':412,'height':915}, user_agent=UA, is_mobile=True, has_touch=True, locale='ko-KR', **({'service_workers':'block'} if LOCAL else {}))
    await ctx.add_init_script("try{localStorage.setItem('jdj_ai_runner','1');localStorage.setItem('jdj_v2','"+V+"')}catch(e){}")
    if LOCAL:   # 병합 전 확인: 운영 화면·운영 AI 서버 그대로, 화면 스크립트(assets/*.js)만 이 작업 폴더 파일로(LOCAL=저장소 경로)
      async def _loc(route):
        u=route.request.url.split('?')[0]; rel=u.split('/jangdaejang-calc/',1)[-1]; fp=os.path.join(LOCAL,rel)
        if rel.startswith('assets/') and rel.endswith('.js') and os.path.isfile(fp): await route.fulfill(path=fp, content_type='application/javascript; charset=utf-8', headers={'cache-control':'no-store'})
        elif rel.rstrip('/') in ('assistant','assistant/index.html') and os.path.isfile(os.path.join(LOCAL,'assistant','index.html')): await route.fulfill(path=os.path.join(LOCAL,'assistant','index.html'), content_type='text/html; charset=utf-8', headers={'cache-control':'no-store'})
        else: await route.continue_()
      await ctx.route('**/jangdaejang-calc/assets/**', _loc); await ctx.route('**/jangdaejang-calc/assistant/**', _loc)
    pg=await ctx.new_page(); errs=[]; reqs=[]; resps=[]
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    def onreq(r):
      if ('workers.dev' in r.url or 'script.google' in r.url) and r.method=='POST':
        pd=r.post_data or ''
        if '"turns"' in pd or '"text"' in pd or 'chat' in r.url:
          reqs.append({'v2':bool(re.search(r'"mode"\s*:\s*"v2"',pd)),'b':re.sub(r'"tools"\s*:\s*\[.*?\]\s*,','',pd,flags=re.S)[:80000]})
    pg.on('request', onreq)
    async def onresp(resp):
      try:
        if ('workers.dev' in resp.url or 'script.google' in resp.url) and resp.request.method=='POST':
          resps.append((await resp.text())[:60000])
      except Exception: pass
    pg.on('response', lambda r_: asyncio.ensure_future(onresp(r_)))
    tr=[]
    for k in range(3):
      try: await pg.goto(URL, wait_until='domcontentloaded', timeout=60000); break
      except Exception as e:
        if k==2: out.append({'id':c['id'],'turns':[{'q':q,'exc':'goto '+str(e)[:100]} for q in c['qs']],'errs':errs}); json.dump(out, open(OUTF,'w'), ensure_ascii=False); await ctx.close(); return
    await pg.wait_for_timeout(6000)
    for q in c['qs']:
      p0=len(resps)
      try: tr.append(await turn(pg,q,reqs)); tr[-1]['resps']=resps[p0:]
      except Exception as e: tr.append({'q':q,'exc':str(e)[:200]})
    out.append({'id':c['id'],'turns':tr,'errs':errs,'t_end':time.strftime('%H:%M:%S')})
    json.dump(out, open(OUTF,'w'), ensure_ascii=False)
    print('done',c['id'],len(out),flush=True)
    await ctx.close()
def meta():
  import subprocess
  g=lambda u: subprocess.run(['gh','api',u,'--jq','.[0].head_sha // .sha'],capture_output=True,text=True).stdout.strip()
  m={'started':time.strftime('%Y-%m-%d %H:%M:%S'),'url':URL}
  try:
    m['main_sha']=subprocess.run(['gh','api','repos/chrisjangdaejang-ux/jangdaejang-calc/commits/main','--jq','.sha'],capture_output=True,text=True).stdout.strip()
    m['pages_sha']=subprocess.run(['gh','api','repos/chrisjangdaejang-ux/jangdaejang-calc/actions/runs?per_page=1&status=success&event=dynamic','--jq','.workflow_runs[0].head_sha'],capture_output=True,text=True).stdout.strip()
  except Exception as e: m['err']=str(e)[:80]
  return m
async def main():
  out=[]; json.dump(meta(),open(OUTF+'.meta.json','w'),ensure_ascii=False); sem=asyncio.Semaphore(PAR)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    await asyncio.gather(*[one(b,c,out,sem) for c in CASES if not ONLY or c['id'] in ONLY], return_exceptions=True)
    await b.close()
asyncio.run(main())
