import asyncio, json, sys, urllib.parse
from playwright.async_api import async_playwright
D=json.load(open('danji.json')); PR=json.load(open('prices2.json')) if len(sys.argv)>2 else {}
OUT=sys.argv[1]
B='https://chrisjangdaejang-ux.github.io/jangdaejang-calc/'
async def main():
  res={}
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':412,'height':915},locale='ko-KR')
    sem=asyncio.Semaphore(4)
    async def one(c,d):
      async with sem:
        pg=await ctx.new_page(); r={}
        u=B+'mine/?d='+urllib.parse.quote('|'.join([d['code'],d['dong'],d['jibun'],d['apt']]))+'&b='+urllib.parse.quote(d['band'])
        try:
          await pg.goto(u,wait_until='domcontentloaded',timeout=60000); await pg.wait_for_timeout(9000)
          r['mine']=await pg.evaluate("()=>document.body.innerText"); r['mine_url']=u
        except Exception as e: r['mine_err']=str(e)[:100]
        for price in PR.get(c,[]):
          try:
            pg2=await ctx.new_page(); txt=f"{d['dong']} {d['apt']} 전용 {d['area']}㎡ 매매 {price}"
            await pg2.add_init_script('window.__JDJ_SHARED='+json.dumps(txt))
            await pg2.goto(B+'check/',wait_until='domcontentloaded',timeout=60000); await pg2.wait_for_timeout(9000)
            try:
              await pg2.get_by_text(d['band'],exact=False).first.click(timeout=3000)
            except Exception: pass
            await pg2.get_by_role('button',name='평가하기').click(timeout=10000); await pg2.wait_for_timeout(8000)
            r.setdefault('check',{})[price]=await pg2.evaluate("()=>document.body.innerText"); await pg2.close(); continue
            r.setdefault('check',{})[price]=await pg.evaluate("()=>document.body.innerText")
          except Exception as e: r.setdefault('check',{})[price]='ERR '+str(e)[:100]
        res[c]=r; await pg.close()
    await asyncio.gather(*[one(c,d) for c,d in D.items()])
    await b.close()
  json.dump(res,open(OUT,'w'),ensure_ascii=False)
asyncio.run(main())
