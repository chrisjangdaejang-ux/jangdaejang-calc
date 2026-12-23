"""등기부 판독 안전 관문 화면 시험(engine #279 12/23 P0) — 합성 문서만 씀(tools/fixtures/reg-failsafe).
같은 글자를 ① 글자 PDF ② 사진(PNG) ③ 스캔 PDF(그림만) 로 만들어 '전세 안전 점검 → 내가 뗀 등기부 올리기'에 올리고
판정(괜찮아요/주의/위험/판독 불가)과 선순위 채권 칸 자동 입력 여부를 확인해요.
사용: python3 tools/reg-failsafe-e2e.py <사이트 주소(끝 /)> <결과 폴더> [390,1440]
CI 에는 넣지 않음(OCR 도구 5MB·시간이 오래 걸림) — 배포 전후 손으로 돌리는 시험."""
import sys, os, json, html, re
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
WIDTHS = [int(w) for w in (sys.argv[3] if len(sys.argv) > 3 else '390,1440').split(',')]
FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'reg-failsafe')
os.makedirs(OUT, exist_ok=True)
def T(n): return open(os.path.join(FX, n), encoding='utf-8').read()
L = T('normal-lien.txt')
CASES = {
  'normal': (T('normal.txt'), 'g'),
  'risk': (T('risk.txt'), 'r'),
  'cancelled': (T('cancelled.txt'), 'g'),
  'unread-eul-missing': (L[:L.index('【 을 구 】')] + '-- 이 하 여 백 --', 'n'),            # ChatGPT ①
  'unread-amount': (L.replace('채권최고액 금240,000,000원', '채권최고액 금24O,OOO,OOO'), 'n'),  # ChatGPT ③
  'unread-truncated': (L.replace('-- 이 하 여 백 --', ''), 'n'),
}
def page_html(text):
  rows = ''.join(f'<div>{html.escape(l)}</div>' for l in text.split('\n'))
  return f'<html><body style="margin:24px;font:18px/1.9 \'Noto Sans CJK KR\',sans-serif;width:1100px;background:#fff;color:#000">{rows}</body></html>'
res = []
with sync_playwright() as p:
  b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
  mk = b.new_page(viewport={'width': 1150, 'height': 1600})
  files = {}
  for k, (t, _) in CASES.items():
    mk.set_content(page_html(t)); pdf = os.path.join(OUT, k + '.pdf'); mk.pdf(path=pdf, width='1150px', height='1600px', print_background=True)
    png = os.path.join(OUT, k + '.png'); mk.screenshot(path=png, full_page=True)
    mk.set_content(f'<html><body style="margin:0"><img src="data:image/png;base64,{__import__("base64").b64encode(open(png,"rb").read()).decode()}" style="width:1150px"></body></html>')
    scan = os.path.join(OUT, k + '-scan.pdf'); mk.pdf(path=scan, width='1150px', height='1600px', print_background=True)
    files[k] = {'pdf': pdf, 'png': png, 'scan': scan}
  for w in WIDTHS:
    ctx = b.new_context(viewport={'width': w, 'height': 900}, device_scale_factor=1, is_mobile=w < 600)
    pg = ctx.new_page()
    for k, (t, want) in CASES.items():
      for form in (['pdf', 'png', 'scan'] if w == WIDTHS[0] else ['pdf']):
        pg.goto(BASE + 'jeonse/safety/', wait_until='domcontentloaded')
        pg.wait_for_selector('[data-ru-file]', state='attached', timeout=30000)
        pg.evaluate("document.getElementById('sen') && (document.getElementById('sen').value='')")
        pg.set_input_files('[data-ru-file]', files[k][form])
        try:
          pg.wait_for_function("() => document.querySelector('.dg-head') || document.querySelector('[data-ru-apply]') || /err/.test((document.querySelector('[data-ru-msg]')||{}).className||'')", timeout=240000)
          if pg.query_selector('[data-ru-apply]') and not pg.query_selector('.dg-head'):
            pg.click('[data-ru-apply]'); pg.wait_for_selector('.dg-head', timeout=30000)
        except Exception as e:
          pass
        head = pg.eval_on_selector('.dg-head', 'e => e.innerText') if pg.query_selector('.dg-head') else ''
        cls = pg.eval_on_selector('.dg-head', 'e => e.className') if pg.query_selector('.dg-head') else ''
        lv = (re.search(r'dg-([gyrn])\b', cls) or [None, ''])[1]
        msg = pg.eval_on_selector('[data-ru-msg]', 'e => e.innerText')
        sen = pg.evaluate("(document.getElementById('sen')||{}).value || ''")
        el = pg.query_selector('#regup')
        shot = os.path.join(OUT, f'{k}-{form}-{w}.png')
        try: el.scroll_into_view_if_needed(); el.screenshot(path=shot)
        except Exception: pg.screenshot(path=shot)
        ok = (lv == want) or (want == 'n' and not lv and 'err' in (pg.eval_on_selector('[data-ru-msg]', 'e => e.className') or ''))
        if form != 'pdf' and want == 'g' and lv == 'n': ok = True     # 사진·스캔은 OCR 이 흐리면 판독 불가(n)도 안전한 쪽 — 괜찮아요로 잘못 나오는 것만 실패
        if want == 'n': ok = ok and sen in ('',)
        if want == 'r' and lv != 'r': ok = False
        r = {'case': k, 'form': form, 'width': w, 'want': want, 'got': lv, 'head': head.split('\n')[0][:80], 'msg': msg[:160], 'senior_field': sen, 'pass': bool(ok)}
        res.append(r); print(json.dumps(r, ensure_ascii=False), flush=True)
    ctx.close()
  b.close()
json.dump(res, open(os.path.join(OUT, 'result.json'), 'w'), ensure_ascii=False, indent=1)
n = sum(1 for r in res if r['pass']); print(f'화면 시험: {n}/{len(res)} 통과'); sys.exit(0 if n == len(res) else 1)
