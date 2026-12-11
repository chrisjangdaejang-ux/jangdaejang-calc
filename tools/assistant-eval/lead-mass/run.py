# 내 비서 '앞 문장 + 단지 질문' 대량 화면 시험(대표 2026-12-10 12:57 — engine #239). 실제 화면(assistant/)을 Playwright 로 열어 질문마다 새 대화(처음부터)로 묻고 새 대화 줄을 모아요.
# 공개 자료는 jangdaejang-data 저장소를 내려받은 폴더에서 바로 돌려줘요(바깥 호출·실제 AI 없음, 비용 0원).
# 사용: JDJ_DATA=<jangdaejang-data 폴더> python3 run.py combo.json out.json single   |   python3 run.py conv.json out.json conv
#      채점: python3 grade.py combo.json out.json [틀린문항.json] · python3 grade-conv.py conv.json out.json [틀린발화.json]
import json, os, sys, threading, http.server, socketserver, functools, time
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('JDJ_SITE', os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))); DATA=os.environ.get('JDJ_DATA', '../jangdaejang-data')
src, out = sys.argv[1], sys.argv[2]; mode = sys.argv[3] if len(sys.argv)>3 else 'single'; lim=int(sys.argv[4]) if len(sys.argv)>4 else 0
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=socketserver.ThreadingTCPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT)); port=srv.server_address[1]
threading.Thread(target=srv.serve_forever,daemon=True).start()
CACHE={}
def route(r):
    u=r.request.url; pre='https://chrisjangdaejang-ux.github.io/jangdaejang-data/'
    if u.startswith(pre):
        f=os.path.join(DATA,u[len(pre):].split('?')[0])
        if os.path.isfile(f):
            if f not in CACHE: CACHE[f]=open(f,'rb').read()
            return r.fulfill(status=200,body=CACHE[f],headers={'content-type':'application/json','access-control-allow-origin':'*'})
        return r.fulfill(status=404,body='')
    if u.startswith('https://script.google.com/'): return r.fulfill(status=200,body='{"ok":false}',headers={'content-type':'application/json','access-control-allow-origin':'*'})
    if u.startswith(f'http://127.0.0.1:{port}'): return r.continue_()
    return r.abort()
HOOK="""(() => { let g; Object.defineProperty(window, 'JDJ_GUIDE', { configurable: true, get() { return g; }, set(v) { g = v; if (v && v.mountChat && !v.__w) { const m = v.mountChat; v.mountChat = function () { const r = m.apply(this, arguments); if (r) window.__CHAT = r; return r; }; v.__w = 1; } } }); })();"""
RUN="""async (B) => { const C = window.__CHAT, out = [];
  const slim = m => ({ t: String(m.t || '').slice(0, 300), sid: m.sid || '', miss: m.miss ? 1 : 0, card: m.card ? { head: m.card.head || '', nums: (m.card.nums || []).map(x => [x.k, x.v]), ex2: (m.card.ex2 || []).slice(0, 4), asOf: m.card.asOf || '' } : null,
    hy: m.hy ? { t: String(m.hy.t || '').slice(0, 300), kind: m.hy.kind || '', tbl: m.hy.tbl ? 1 : 0, nums: (m.hy.nums||[]).length } : null, dj: m.dj ? m.dj.apt : (m.cx && m.cx.dj ? m.cx.dj.apt : ''), quick: (m.quick || []).map(q => q[1]).slice(0, 5), links: (m.links || []).map(l => l.t).slice(0, 4), offer: m.offer ? 1 : 0, care: m.care ? 1 : 0, menu: m.menu ? 1 : 0, lead: m.lead ? 1 : 0 });
  for (const it of B) {
    if (it.clear) C.clear();
    const n0 = C.log().length, t0 = performance.now();
    let to = false; await Promise.race([C.ask(it.q), new Promise(r => setTimeout(() => { to = true; r(); }, 20000))]);
    out.push({ id: it.id, ms: Math.round(performance.now() - t0), to, msgs: C.log().slice(n0).filter(m => m && m.who === 'bot' && !m.typing && !m.offer && !m.care).map(slim) });
  }
  return out; }"""
items=json.load(open(src))
if lim: items=items[:lim]
res=[]; t0=time.time()
with sync_playwright() as p:
    b=p.chromium.launch()
    def page():
        c=b.new_context(viewport={'width':390,'height':844},locale='ko-KR',timezone_id='Asia/Seoul',service_workers='block')
        c.add_init_script(HOOK); c.route('**/*',route); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)[:200]))
        pg.goto(f'http://127.0.0.1:{port}/assistant/',wait_until='networkidle'); pg.wait_for_function('() => !!window.__CHAT', timeout=20000); pg.wait_for_timeout(1500)
        return c,pg,errs
    if mode=='single':
        c,pg,errs=page(); BS=40
        for i in range(0,len(items),BS):
            if i and i%400==0: c.close(); c,pg,errs=page()
            B=[dict(id=x['id'],q=x['q'],clear=True) for x in items[i:i+BS]]
            res+=pg.evaluate(RUN,B)
            print(i+BS, round(time.time()-t0), file=sys.stderr, flush=True)
    else:
        # conv: items = [{id, turns:[{q,...}]}] — 한 대화씩 새 화면 상태(clear 처음만)
        c,pg,errs=page()
        for k,cv in enumerate(items):
            if k and k%10==0: c.close(); c,pg,errs=page()
            B=[dict(id=f"{cv['id']}-{j}",q=tn['q'],clear=(j==0)) for j,tn in enumerate(cv['turns'])]
            res+=pg.evaluate(RUN,B)
            print(k+1, round(time.time()-t0), file=sys.stderr, flush=True)
    b.close()
json.dump(res,open(out,'w'),ensure_ascii=False)
print('done',len(res),round(time.time()-t0),'s')
