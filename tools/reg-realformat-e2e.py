"""실제 문서 형식 화면 시험(engine #279 · 12/24 대표 실제 등기부 2건의 '모양'만 가짜 값으로 재현 — 실제 이름·주소·번호 없음).
① 다른 앱의 '집합건물 등기사항 재구성(말소사항 포함)' 화면 캡처(휴대폰 1080×2400): 쪽마다 머리말·꼬리 'N/M', 주황 안내 띠, 옅은 워터마크,
   이름 가림(*), 말소는 빨간 취소선, 좁은 등기목적 칸 줄바꿈, 맨 뒤 '주요 등기사항 요약' — 캡처 사이에 4쪽(표제부) 가운데가 빠진 것까지.
② 인터넷등기소 '열람용' 스캔 PDF 모양(글자 없는 그림 PDF): 권리자 칸 주소 '…아파트 108-1203'·법인등록번호, 하단 '실선으로 그어진 부분은 말소사항' 안내.
'전세 안전 점검 → 내가 뗀 등기부 올리기'에 올려 판정·집주인·신탁·선순위 칸을 확인해요.
사용: python3 tools/reg-realformat-e2e.py <사이트 주소(끝 /)> <결과 폴더> [사례 이름,…]
CI 에는 넣지 않음(기기 안 OCR 이 사진마다 수십 초) — 배포 전후 손으로 돌리는 시험."""
import sys, os, re, json, html, base64
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None
os.makedirs(OUT, exist_ok=True)
E = html.escape

CSS = """body{margin:0;background:#F2F3F5;font-family:'Noto Sans CJK KR',sans-serif;color:#222;width:540px}
.bar{background:#111;color:#fff;height:138px;padding:0 30px;display:flex;flex-direction:column;justify-content:center}.bar b{font-size:26px}.bar span{font-size:17px;color:#ccc;margin-left:64px}
.ban{background:#FF6600;color:#222;font-size:11px;text-align:center;padding:9px 0}
.pg{position:relative;padding:22px 24px 10px;min-height:520px}.pg h2{text-align:center;font-size:17px;margin:12px 0 2px}.pg h3{text-align:center;font-size:12px;margin:0 0 12px}
.wm{position:absolute;left:0;right:0;top:170px;text-align:center;font-size:46px;font-weight:900;color:rgba(0,0,0,.035);line-height:1.4;pointer-events:none}
.ad{font-size:12px;margin:0 0 6px}
table{width:100%;border-collapse:collapse;background:#fff;font-size:9.5px;border:1px solid #888;table-layout:fixed}td,th{border:1px solid #aaa;padding:6px 5px;vertical-align:top;line-height:1.45}
th{background:#E9EAEC;font-weight:500}tr>td:first-child{text-align:center}.tt{background:#E9EAEC;font-size:13px;font-weight:700;text-align:left;padding:8px}
.s{text-decoration:line-through;text-decoration-color:#D24F4F;text-decoration-thickness:1.4px;color:#333}
.ft{display:flex;justify-content:space-between;font-size:12px;padding:16px 24px 18px}.ft b{font-weight:700}
.gr{color:#999;text-align:center;padding:16px}"""

def page(title_sub, inner, n, tot):
  return f"""<div class="ban">본 자료는 등기사항전부증명서 원문 데이터를 가공한 문서로, <b>법적인 효력을 갖지 않습니다.</b></div>
<div class="pg" data-p="{n}"><div class="wm">가상부동산<br>권리분석<br>(법적효력 없음)</div><h2>가상부동산 집합건물 등기사항</h2><h3>- {title_sub} -</h3>
<p class="ad">[ 집합건물 ] 가상시 가상구 시험동 100외 3필지 가상타워 제***층 제***호</p>{inner}</div>
<div class="ft" data-f="{n}"><span>등기사항전부증명서 원본발급일시: 2026/12/12 11:15:24</span><b>{n}/{tot}</b></div>"""

COLS = '<table><colgroup><col style="width:9%"><col style="width:17%"><col style="width:18%"><col style="width:18%"><col style="width:38%"></colgroup>'
def S(t, on): return f'<span class="s">{t}</span>' if on else t
def gap_table(v):
  rows = ['<tr><td>1</td><td>소유권보존</td><td>2008년 6월 2일<br>제11111호</td><td></td><td>공유자 주식회사가상엔터 150111-0000002<br>가상시 가상구 시험동 50-5 가상빌딩 5층<br><br>공유자 주식회사가상개발 110111-0000001<br>가상시 가상구 시험동 50-5 가상빌딩 5층</td></tr>']
  live = v.get('trust') == 'live'
  rows.append(f'<tr><td rowspan=2>2</td><td>{S("공유자전원지분전<br>부이전", not live)}</td><td>{S("2008년 6월 2일<br>제11112호", not live)}</td><td>{S("2008년 5월 28일<br>신탁", not live)}</td><td>{S("수탁자 가상신탁주식회사 가상시 가상구 삼성동 99-1", not live)}</td></tr><tr><td>{S("신탁", not live)}</td><td></td><td></td><td>{S("신탁원부 제2008-31호", not live)}</td></tr>')
  if not live:
    rows.append('<tr><td rowspan=2>3</td><td>소유권이전</td><td>2008년 9월 1일<br>제22221호</td><td>2008년 8월 29일<br>신탁재산의귀속</td><td>공유자 주식회사가상엔터 150111-0000002<br>가상시 가상구 시험동 50-5 가상빌딩 5층<br><br>공유자 주식회사가상개발 110111-0000001</td></tr><tr><td>2번 신탁등기말소</td><td></td><td>신탁재산의귀속</td><td></td></tr>')
    rows.append('<tr><td>4</td><td>공유자전원지분전<br>부이전</td><td>2008년 9월 1일<br>제22222호</td><td>2004년 2월 9일<br>매매</td><td>소유자 진** ******-*******<br>가상시 가상구 가상동 ***</td></tr>')
    rows.append('<tr><td>4-1</td><td>4번등기명의인표<br>시변경</td><td>2014년 3월 4일<br>제33331호</td><td>2014년 2월 20일<br>전거</td><td>진**의 주소 가상시 가상구 가상대로 ***</td></tr>')
  return COLS + '<tr><td class="tt" colspan=5>갑 구 ( 소유권에 관한 사항 )</td></tr><tr><th>순위<br>번호</th><th>등 기 목 적</th><th>접 수</th><th>등 기 원 인</th><th>권리자 및 기타사항</th></tr>' + ''.join(rows) + '</table>'
def eul_table(v):
  rows = []
  if v.get('jeonse') != 'none':
    st = v.get('jeonse') == 'cancel'
    rows.append(f'<tr><td>1</td><td>{S("전세권설정", st)}</td><td>{S("2014년 3월 4일<br>제33332호", st)}</td><td>{S("2014년 2월 25일<br>설정계약", st)}</td><td>{S("전세금 금190,000,000원<br>전세권자 김** ******-*******<br>가상시 가상구 가상로3길 ***", st)}</td></tr><tr><td>1-1</td><td></td><td></td><td></td><td></td></tr>')
    if st and not v.get('noref'): rows.append('<tr><td>2</td><td>1번전세권설정등<br>기말소</td><td>2015년 7월 6일<br>제44441호</td><td>2015년 7월 6일<br>해지</td><td></td></tr>')
  if v.get('mort'):
    n = len([r for r in rows if r.startswith('<tr><td>') and not r.startswith('<tr><td>1-1')]) + 1
    rows.append(f'<tr><td>{n}</td><td>근저당권설정</td><td>2016년 2월 3일<br>제55551호</td><td>2016년 2월 3일<br>설정계약</td><td>채권최고액 금180,000,000원<br>채무자 진**<br>가상시 가상구 가상아파트 108-1203<br>근저당권자 가상은행 110111-0000000</td></tr>')
  if not rows: return '<table><tr><td class="tt" colspan=5>을 구 ( 소유권 이외의 권리에 관한 사항 )</td></tr><tr><td colspan=5 class="gr">기록사항 없음</td></tr></table>'
  return COLS + '<tr><td class="tt" colspan=5>을 구 ( 소유권 이외의 권리에 관한 사항 )</td></tr><tr><th>순위<br>번호</th><th>등 기 목 적</th><th>접 수</th><th>등 기 원 인</th><th>권리자 및 기타사항</th></tr>' + ''.join(rows) + '</table>'
def summ(v):
  own = '가상신탁주식회사 (수탁자)' if v.get('trust') == 'live' else '진** (소유자)'
  eul = '근저당권설정 채권최고액 금180,000,000원' if v.get('mort') else '기록사항 없음'
  return f"""<table><tr><td class="tt" colspan=5>1. 소유지분현황 ( 갑구 )</td></tr><tr><th>등기명의인</th><th>(주민)등록번호</th><th>최종지분</th><th>주 소</th><th>순위<br>번호</th></tr><tr><td>{own}</td><td>******-*******</td><td>단독소유</td><td>가상시 가상구 가상대로 ***</td><td>4</td></tr></table><br>
<table><tr><td class="tt" colspan=5>2. 소유지분을 제외한 소유권에 관한 사항 ( 갑구 )</td></tr><tr><td colspan=5 class="gr">기록사항 없음</td></tr></table><br>
<table><tr><td class="tt" colspan=5>3. (근)저당권 및 전세권 등 ( 을구 )</td></tr><tr><td colspan=5 class="gr">{eul}</td></tr></table>"""
def recon_html(v):
  tot = 7
  title1 = '<table><tr><td class="tt" colspan=4>표 제 부 ( 1동의 건물의 표시 )</td></tr><tr><th>표시번호</th><th>소재지번, 건물명칭 및 번호</th><th>건물내역</th><th>등기원인 및 기타사항</th></tr><tr><td>1</td><td>가상시 가상구 시험동 100 가상타워</td><td>철근콘크리트조 20층 업무시설</td><td></td></tr></table>'
  title2 = '<table><tr><td class="tt" colspan=4>( 대지권의 목적인 토지의 표시 )</td></tr><tr><th>표시번호</th><th>소 재 지 번</th><th>지 목</th><th>면 적</th></tr>' + ''.join(f'<tr><td>1</td><td>{i}. 가상시 가상구 시험동 100-{i}</td><td>대</td><td>{400 + i * 7}.2㎡</td></tr>' for i in range(1, 6)) + '</table>'
  title3 = '<table><tr><td class="tt" colspan=4>표 제 부 ( 전유부분의 건물의 표시 )</td></tr><tr><th>표시번호</th><th>접 수</th><th>건물번호</th><th>건물내역</th></tr><tr><td>1</td><td>2008년6월2일</td><td>제10층 제1001호</td><td>철근콘크리트구조 84.9㎡</td></tr></table>'
  cover = '<h2 style="font-size:22px;margin-top:60px">가상부동산<br>집합건물 등기사항 재구성<br>(말소사항 포함)</h2><p style="font-size:10px;text-align:center;margin-top:40px">본 문서는 2026년 12월 12일 발급된 등기사항전부증명서를 가공한 문서로 법적인 효력을 갖지 않으며,<br>상세주소, 소유자 및 채권자 이름 등 일부 정보는 숨김 처리(*) 되었습니다.</p>'
  pages = [('주의사항', cover), ('표제부', title1), ('표제부', title2), ('표제부', title3), ('갑구', gap_table(v)), ('을구', eul_table(v)), ('주요 등기사항 요약 (참고용)', summ(v))]
  body = ''.join(page(t, inner, i + 1, tot) for i, (t, inner) in enumerate(pages))
  return f'<html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>'

def shots(pg, v, out_prefix):
  """긴 문서를 한 번 찍고(2배) 휴대폰 캡처처럼 잘라 붙임: 위 검은 앱 머리줄(쪽 번호처럼 보이는 앱 표시 포함) + 문서 일부. 'skip' 쪽은 가운데가 어느 캡처에도 없음"""
  from PIL import Image
  import io
  pg.set_viewport_size({'width': 540, 'height': 1200})
  pg.set_content(recon_html(v))
  ys = pg.evaluate("""() => { const o = {}; document.querySelectorAll('[data-f]').forEach(e => { o[e.dataset.f] = e.getBoundingClientRect().top + scrollY; }); return o; }""")
  full = Image.open(io.BytesIO(pg.screenshot(full_page=True))).convert('RGB')
  skip = v.get('skip', 4)
  starts = [0] + [ys[str(k - 1)] - 8 for k in range(2, 8) if k != skip]
  files = []
  for i, y0 in enumerate(starts):
    pg.set_content(f'<html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="bar"><b>&lt;&nbsp;&nbsp;등기사항 재구성</b><span>{i + 1}/{len(starts)}</span></div></body></html>')
    bar = Image.open(io.BytesIO(pg.screenshot(clip={'x': 0, 'y': 0, 'width': 540, 'height': 138}))).convert('RGB')
    y = int(y0 * 2); y = max(0, min(y, full.height - (2400 - bar.height)))
    im = Image.new('RGB', (1080, 2400), (17, 18, 20)); im.paste(bar.resize((1080, bar.height * 1080 // bar.width)), (0, 0))
    im.paste(full.crop((0, y, 1080, min(full.height, y + 2400 - 276))), (0, 276))
    f = out_prefix + f'-{i + 1:02d}.jpg'; im.save(f, quality=90); files.append(f)
  return files

IROS_TXT = lambda v: f"""<html><head><meta charset="utf-8"><style>body{{margin:30px;font:15px/1.7 'Noto Sans CJK KR',sans-serif;width:780px;color:#111}}table{{border-collapse:collapse;width:100%}}td{{border:1px solid #333;padding:3px 6px;vertical-align:top}}.c{{text-align:center}}.s{{text-decoration:line-through}}</style></head><body>
<p>등기사항전부증명서(말소사항 포함) - 집합건물 -</p><p>고유번호 0000-2011-000000</p><p>[집합건물] 가상시 가상구 시험동 12-3 가상아파트 제101동 제10층 제1001호</p>
<table><tr><td class="c" colspan=5>【 표 제 부 】 ( 전유부분의 건물의 표시 )</td></tr><tr><td>1</td><td>2011년3월3일</td><td>제10층 제1001호</td><td>철근콘크리트구조 101.5㎡</td><td>도면 제2012-55호</td></tr></table><br>
<table><tr><td class="c" colspan=5>【 갑 구 】 ( 소유권에 관한 사항 )</td></tr><tr><td>순위번호</td><td>등기목적</td><td>접수</td><td>등기원인</td><td>권리자 및 기타사항</td></tr>
<tr><td>1</td><td>소유권보존</td><td>2011년3월3일<br>제10001호</td><td></td><td>소유자 박** 700101-*******<br>가상도 가상시 장안구 시험동 77<br>가상타운아파트 108-1203</td></tr></table><br>
<table><tr><td class="c" colspan=5>【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )</td></tr><tr><td>순위번호</td><td>등기목적</td><td>접수</td><td>등기원인</td><td>권리자 및 기타사항</td></tr>
<tr><td>1</td><td>근저당권설정</td><td>2011년3월3일<br>제10002호</td><td>2010년11월19일<br>설정계약</td><td>채권최고액 금240,000,000원<br>채무자 박**<br>가상도 가상시 장안구 시험동 77<br>가상타운아파트 108-1203<br>근저당권자 가상협동조합중앙회<br>110111-0000000<br>가상시 중구 가상로1가 9<br>( 시험동지점 )</td></tr>
{'<tr><td>2</td><td class="s">근저당권설정</td><td class="s">2015년1월2일<br>제100호</td><td class="s">2015년1월2일<br>설정계약</td><td class="s">채권최고액 금60,000,000원<br>근저당권자 가상은행 110111-0000001</td></tr><tr><td>3</td><td>2번근저당권설정등기말소</td><td>2016년5월2일<br>제200호</td><td>2016년5월2일<br>해지</td><td></td></tr>' if v.get('second') else ''}
</table><p style="text-align:center">- 이 하 여 백 -</p><p>관할등기소 가상지방법원 등기국</p>
<p style="font-size:12px">* 실선으로 그어진 부분은 말소사항을 표시함. * 기록사항 없는 갑구, 을구는 '기록사항 없음' 으로 표시함.<br>* 본 등기사항증명서는 열람용이므로 출력하신 등기사항증명서는 법적인 효력이 없습니다.</p>
<p>열람일시 : 2026년12월19일 17시12분37초 &nbsp;&nbsp;&nbsp; 1/1</p></body></html>"""

CASES = {
  # 이름: (종류, 변형, 기대 판정, 기대 선순위 칸, 확인할 글자)
  'recon-real':     ('recon', {'trust': 'ended', 'jeonse': 'cancel'}, 'g', '0', ['단독 소유', '말소된(끝난)', '전세권 기록은 있어요', '표제부']),
  'recon-full':     ('recon', {'trust': 'ended', 'jeonse': 'cancel', 'skip': 0}, 'g', '0', ['단독 소유', '말소된(끝난)']),
  'recon-mortgage': ('recon', {'trust': 'ended', 'jeonse': 'cancel', 'mort': 1, 'skip': 0}, 'y', '18,000', ['1억']),
  'recon-trust':    ('recon', {'trust': 'live', 'jeonse': 'none', 'skip': 0}, 'r', '', ['신탁']),
  'recon-noref':    ('recon', {'trust': 'ended', 'jeonse': 'cancel', 'noref': 1, 'skip': 0}, 'n', '', ['줄이 그어져']),
  'iros-scan':      ('iros', {}, 'y', '24,000', ['2억', '단독 소유']),
  'iros-scan-2':    ('iros', {'second': 1}, 'y', '24,000', ['2억', '단독 소유']),
}
res = []
with sync_playwright() as p:
  b = p.chromium.launch()
  mk = b.new_page(device_scale_factor=2)
  for name, (kind, v, want, wsen, words) in CASES.items():
    if ONLY and name not in ONLY: continue
    if kind == 'recon': files = shots(mk, v, os.path.join(OUT, name))
    else:
      mk.set_viewport_size({'width': 840, 'height': 1188}); mk.set_content(IROS_TXT(v)); png = os.path.join(OUT, name + '.png'); mk.screenshot(path=png, full_page=True)
      mk.set_content(f'<html><body style="margin:0"><img src="data:image/png;base64,{base64.b64encode(open(png, "rb").read()).decode()}" style="width:840px"></body></html>')
      f = os.path.join(OUT, name + '-scan.pdf'); mk.pdf(path=f, width='840px', height=f'{mk.evaluate("document.body.scrollHeight") + 4}px', print_background=True); files = [f]
    pg = b.new_page(viewport={'width': 412, 'height': 900})
    pg.goto(BASE + 'jeonse/safety/', wait_until='domcontentloaded'); pg.wait_for_selector('[data-ru-file]', state='attached', timeout=30000)
    pg.set_input_files('[data-ru-file]', files)
    try:
      pg.wait_for_function("() => document.querySelector('.dg-head') || document.querySelector('[data-ru-apply]') || /err/.test((document.querySelector('[data-ru-msg]')||{}).className||'')", timeout=600000)
      if pg.query_selector('[data-ru-apply]') and not pg.query_selector('.dg-head'): pg.click('[data-ru-apply]'); pg.wait_for_selector('.dg-head', timeout=60000)
    except Exception as e: print('대기 실패', name, e)
    pg.wait_for_timeout(800)
    head = pg.eval_on_selector('.dg-head', 'e => e.innerText') if pg.query_selector('.dg-head') else ''
    cls = pg.eval_on_selector('.dg-head', 'e => e.className') if pg.query_selector('.dg-head') else ''
    lv = (re.search(r'dg-([gyrn])\b', cls) or [None, ''])[1]
    txt = pg.inner_text('#regup') if pg.query_selector('#regup') else pg.inner_text('body')
    sen = pg.evaluate("(document.getElementById('sen')||{}).value || ''")
    okk = lv == want and (wsen == '' and sen in ('', '0') and want in ('r', 'n') or sen == wsen or (wsen == '0' and sen in ('0', ''))) and all(w in txt for w in words)
    try: pg.query_selector('#regup').screenshot(path=os.path.join(OUT, name + '-result.png'))
    except Exception: pass
    safe = lv == want or lv == 'n' or (want == 'r' and lv == 'r')            # 판독이 흐려 '확인 필요'로 멈춘 것은 안전 쪽 — 반대(없는 위험·놓친 위험)는 위험한 오류
    res.append({'case': name, 'ok': okk, 'safe': safe, 'lv': lv, 'want': want, 'sen': sen, 'head': head.replace('\n', ' ')[:160], 'missing': [w for w in words if w not in txt]})
    print(('통과' if okk else '실패'), json.dumps(res[-1], ensure_ascii=False))
    pg.close()
  b.close()
json.dump(res, open(os.path.join(OUT, 'result.json'), 'w'), ensure_ascii=False, indent=1)
n = sum(r['ok'] for r in res); sf = sum(r['safe'] for r in res)
print(f'실제 문서 형식 화면 시험: 기대 결과 {n}/{len(res)} · 안전 쪽(잘못된 안전·위험 없음) {sf}/{len(res)}'); sys.exit(0 if sf == len(res) else 1)
