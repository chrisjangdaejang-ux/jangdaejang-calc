# -*- coding: utf-8 -*-
"""등기부 서류 올리기 형태별 시험 문서 만들기(가상 데이터만) — 사용: python3 tools/reg-variants/make.py <출력 폴더>
만드는 것(경우마다 cases.py 의 forms):
  pdf-wide     같은 PDF 에서 등기목적 칸만 넓힌 판(목적 글자 줄바꿈 없음 — 원인 가르기용)
  pdf          인터넷등기소 열람 PDF 모양(글자층 있음, 쪽 머리·쪽 번호·말소 빨간 줄·'열람용' 바탕 글자·주요 등기사항 요약)
  scan         같은 내용을 그림으로만 담은 스캔 PDF(글자층 없음)
  photo-ok     종이를 휴대폰으로 바로 찍은 사진(쪽마다 1장, 약간 어둡고 JPG)
  photo-tilt   기울어짐(7도)+원근 · photo-dark 어두움 · photo-glare 형광등 반사 · photo-crop 아래 30% 잘림 · photo-pages 쪽마다 1장(여러 장, 순서 그대로)
  shot-viewer  휴대폰 PDF 보기 화면 캡처(위 상태줄·아래 버튼, 한 장에 두 쪽 경계)
  shot-recon   다른 앱이 다시 그린 등기부 화면 캡처(큰 워터마크·상단 앱 숫자·아래 버튼·한 장에 쪽 번호 2개·이름 김**·주민번호 ******-*******)
  shot-recon-rev 위와 같지만 최신 줄이 위에 오는(역순) 재구성본
필요: playwright(파이썬)·Chrome, pdftoppm, Pillow·numpy. 출력 폴더에 manifest.json(경우·형태·파일 목록)을 남겨요. 실제 등기부·사진은 쓰지 않아요."""
import sys, os, json, html, math, random, subprocess, glob, importlib.util
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageFont
import numpy as np
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('cases', os.path.join(HERE, 'cases.py')); C = importlib.util.module_from_spec(spec); spec.loader.exec_module(C)
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/reg-variants'
ONLY = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
os.makedirs(OUT, exist_ok=True)
E = html.escape
FONT = "'Noto Sans CJK KR','Noto Sans KR',sans-serif"
ASOF = '2026년12월28일 14시05분33초'

def br(s): return '<br>'.join(E(x) for x in str(s).split('\n'))
def cells(r):
    recv = r['recv'].split(' ', 1); cause = r['cause'].split(' ', 1) if r['cause'] else ['']
    return [r['no'], r['purpose'], '\n'.join(recv), '\n'.join(cause), r['who']]

CSS = f"""@page{{size:A4;margin:16mm 12mm 18mm 12mm}}*{{box-sizing:border-box}}body{{font-family:{FONT};font-size:8.8pt;color:#000;margin:0}}
.wm{{position:fixed;top:40%;left:12%;font-size:90pt;color:rgba(0,0,0,.06);transform:rotate(-30deg);z-index:-1;font-weight:700}}
h1{{font-size:15pt;text-align:center;margin:2mm 0 1mm}}.hd{{display:flex;justify-content:space-between;font-size:9pt;margin:0 0 2mm}}
table{{width:100%;border-collapse:collapse;margin:0 0 3mm;table-layout:fixed}}td,th{{border:1px solid #000;padding:1.2mm 1.4mm;vertical-align:top;line-height:1.45;word-break:break-all}}
th{{font-weight:400;background:#fff}}.sec{{text-align:center;font-weight:700;font-size:10.5pt}}.sec b{{letter-spacing:4mm}}
tr.x td{{background:linear-gradient(to bottom right,transparent calc(50% - 1px),#E00 calc(50%),transparent calc(50% + 1px))}}tr.x td span{{text-decoration:line-through;text-decoration-color:#E00}}
.end{{text-align:center;margin:3mm 0}}.sum h2{{font-size:12pt;text-align:center}}.sum p{{margin:1mm 0}}.pb{{break-before:page}}"""

def table(title, head, rows, colw, xrows=()):
    th = ''.join(f'<th>{E(h)}</th>' for h in head); cg = '<colgroup>' + ''.join(f'<col style="width:{w}%">' for w in colw) + '</colgroup>'
    body = ''.join(f'<tr class="{"x" if i in xrows else ""}">' + ''.join(f'<td><span>{br(c)}</span></td>' for c in r) + '</tr>' for i, r in enumerate(rows))
    return f'<table>{cg}<tr><td class="sec" colspan="{len(head)}">{title}</td></tr><tr>{th}</tr>{body}</table>'

def kind_head(c): return {'unit': '집합건물', 'bldg': '건물', 'land': '토지'}[c['kind']]

def iros_html(c, wide=False):
    k, t = kind_head(c), C.bldg_title(c['kind'])
    out = [f'<div class="wm">열 람 용</div><h1>등기사항전부증명서(말소사항 포함) - {k}</h1>',
           f'<div class="hd"><span>[{k}] {E(c["addr"])}</span><span>고유번호 1234-5678-{abs(hash(c["id"])) % 900000 + 100000}</span></div>']
    if c['kind'] == 'unit':
        out.append(table('【 표 제 부 】 ( 1동의 건물의 표시 )', ['표시번호', '접 수', '소재지번,건물명칭 및 번호', '건 물 내 역', '등기원인 및 기타사항'], t['rows'], [8, 13, 30, 29, 20]))
        out.append(table('【 표 제 부 】 ( 전유부분의 건물의 표시 )', ['표시번호', '접 수', '건 물 번 호', '건 물 내 역', '등기원인 및 기타사항'], t['rows2'], [8, 13, 30, 29, 20]))
    elif c['kind'] == 'land':
        out.append(table('【 표 제 부 】 ( 토지의 표시 )', ['표시번호', '접 수', '소 재 지 번', '지목 · 면적', '등기원인 및 기타사항'], t['rows'], [8, 13, 30, 19, 30]))
    else:
        out.append(table('【 표 제 부 】 ( 건물의 표시 )', ['표시번호', '접 수', '소재지번 및 건물번호', '건 물 내 역', '등기원인 및 기타사항'], t['rows'], [8, 13, 30, 29, 20]))
    H, W = ["순위번호", "등 기 목 적", "접 수", "등 기 원 인", "권리자 및 기타사항"], [7, 15, 17, 19, 42]
    if wide: W = [6, 24, 17, 19, 34]   # 등기목적 칸을 넓혀 목적 글자가 줄바꿈되지 않는 판(원인 가르기용)
    long = c.get('pages', 1) >= 3
    out.append(table('【 갑 구 】 ( 소유권에 관한 사항 )', H, [cells(r) for r in c['gap']], W, {i for i, r in enumerate(c['gap']) if r['x']}))
    if c['eul']:
        eul = c['eul']
        if long:   # 을구를 둘로 나눠 쪽 경계를 넘게(실제 열람본처럼 다음 쪽에서 같은 표가 이어짐)
            h = len(eul) // 2
            out.append(table('【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )', H, [cells(r) for r in eul[:h]], W, {i for i, r in enumerate(eul[:h]) if r['x']}))
            out.append('<div class="pb"></div>' + table('', H, [cells(r) for r in eul[h:]], W, {i for i, r in enumerate(eul[h:]) if r['x']}).replace('<tr><td class="sec" colspan="5"></td></tr>', ''))
        else:
            out.append(table('【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )', H, [cells(r) for r in eul], W, {i for i, r in enumerate(eul) if r['x']}))
    out.append('<div class="end">-- 이 하 여 백 --</div>')
    out.append(summary_html(c))
    return f'<html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(out)}</body></html>'

def summary_html(c):
    ex = c['expect']
    live = lambda a: [r for r in a if not r['x'] and '말소' not in r['purpose']]
    own = ex.get('owners') and ' / '.join(f'{n} (공유자) 지분 {d}분의 {u}' for n, u, d in ex['owners']) or f'{ex.get("owner", "")} (소유자)'
    gl = [r for r in live(c['gap']) if '소유권' not in r['purpose'].split('\n')[0] or '가등기' in r['purpose']]
    el = [r for r in live(c['eul']) if '변경' not in r['purpose']]
    p = [f'<div class="pb sum"><h2>주요 등기사항 요약 (참고용)</h2><p>[주의사항] 본 주요 등기사항 요약은 증명서상에 말소되지 않은 사항을 간략히 요약한 것으로 증명서로서의 기능을 제공하지 않습니다.</p>',
         f'<p>고유번호 · [{kind_head(c)}] {E(c["addr"])}</p><p>1. 소유지분현황 ( 갑구 )</p><p>{E(own)}</p><p>2. 소유지분을 제외한 소유권에 관한 사항 ( 갑구 )</p>']
    p += [f'<p>{E(r["no"])} {E(r["purpose"].replace(chr(10), " "))} {E(r["recv"])}</p>' for r in gl] or ['<p>- 기록사항 없음</p>']
    p.append('<p>3. (근)저당권 및 전세권 등 ( 을구 )</p>')
    p += [f'<p>{E(r["no"])} {E(r["purpose"])} {E(r["recv"])}</p>' for r in el] or ['<p>- 기록사항 없음</p>']
    p.append(f'<p>[참고사항] 열람일시 : {ASOF}</p></div>')
    return ''.join(p)

FOOT = f'<div style="font-size:8pt;width:100%;padding:0 12mm;display:flex;justify-content:space-between;font-family:{FONT}"><span>열람일시 : {ASOF}</span><span><span class="pageNumber"></span>/<span class="totalPages"></span></span></div>'
HEADT = '<div></div>'

def contract_html():
    rows = [('소재지', '서울특별시 가상구 시험동 123 가상아파트 제101동 제1001호'), ('임대할 부분', '전부 84.97㎡'), ('보증금', '금 이억오천만원정 (₩250,000,000)'),
            ('계약금', '금 이천오백만원정은 계약시에 지불하고 영수함'), ('잔금', '금 이억이천오백만원정은 2027년 2월 28일에 지불한다'), ('임대차 기간', '2027년 2월 28일부터 2029년 2월 27일까지')]
    t = '<colgroup><col style="width:22%"><col></colgroup>' + ''.join(f'<tr><th>{E(a)}</th><td>{E(b)}</td></tr>' for a, b in rows)
    return f"""<html><head><meta charset="utf-8"><style>{CSS}</style></head><body><h1>주택 전세 계약서</h1>
<p>임대인과 임차인 쌍방은 아래 표시 주택에 관하여 다음 계약 내용과 같이 임대차계약을 체결한다.</p><table>{t}</table>
<p>제1조 (목적) 위 부동산의 임대차에 한하여 임대인과 임차인은 합의에 의하여 임차보증금을 위와 같이 지불하기로 한다.</p>
<p>제2조 (존속기간) 임대인은 위 부동산을 임대차 목적대로 사용할 수 있는 상태로 2027년 2월 28일까지 임차인에게 인도한다.</p>
<p>특약사항: 임대인은 잔금일까지 근저당권 등 담보권을 설정하지 않는다.</p>
<table><tr><th>임대인</th><td>성명 박시험 · 주민등록번호 800202-******* · 주소 서울특별시 가상구 시험로 10</td></tr>
<tr><th>임차인</th><td>성명 한샘플 · 주민등록번호 900303-******* · 주소 경기도 예시시 모의로 9</td></tr>
<tr><th>개업공인중개사</th><td>사무소 가상공인중개사사무소 · 대표 최예시 · 등록번호 가상-2026-0001</td></tr></table></body></html>"""

def ledger_html():
    own = [('2015.03.02', '소유권보존', '가상건설주식회사', '110111-*******'), ('2015.06.10', '소유권이전', '김가상', '700101-*******'), ('2025.09.01', '소유권이전', '박시험', '800202-*******')]
    t = ''.join(f'<tr><td>{a}</td><td>{b}</td><td>{E(c)}</td><td>{d}</td><td>1/1</td></tr>' for a, b, c, d in own)
    return f"""<html><head><meta charset="utf-8"><style>{CSS}</style></head><body><h1>집합건축물대장(전유부, 갑)</h1>
<table><tr><th>고유번호</th><td>1100000000-3-01230000</td><th>명칭</th><td>가상아파트</td><th>호명칭</th><td>101동 1001호</td></tr>
<tr><th>대지위치</th><td colspan="3">서울특별시 가상구 시험동</td><th>지번</th><td>123</td></tr></table>
<table><tr><td class="sec" colspan="5">전유부분</td></tr><tr><th>구분</th><th>층별</th><th>구조</th><th>용도</th><th>면적(㎡)</th></tr><tr><td>주</td><td>10층</td><td>철근콘크리트구조</td><td>아파트</td><td>84.97</td></tr></table>
<table><tr><td class="sec" colspan="5">소유자현황</td></tr><tr><th>변동일자</th><th>변동원인</th><th>성명(명칭)</th><th>주민(법인)등록번호</th><th>소유권지분</th></tr>{t}</table>
<p>이 등(초)본은 건축물대장의 원본내용과 틀림없음을 증명합니다. 발급일 2026년 12월 28일 · 가상구청장</p></body></html>"""

def recon_html(c, rev=False, pg=(1, 2)):
    """다른 앱이 다시 그린 등기부 — 표 대신 카드, 이름 가림(김**), 주민번호 ******-*******, 큰 워터마크, 상단 앱 숫자, 아래 버튼, 쪽 번호 2개"""
    mk = lambda s: s[0] + '*' * (len(s) - 1) if s and '주식회사' not in s and '은행' not in s and '신탁' not in s and '조합' not in s and '공단' not in s and not s.endswith('구') else s
    def card(r):
        who = r['who'].split('\n')
        nm = ''
        for w in who:
            for role in ('소유자 ', '근저당권자 ', '수탁자 ', '채권자 ', '전세권자 ', '임차권자 ', '공유자 ', '가등기권자 ', '권리자 '):
                if w.startswith(role): nm = nm or (role.strip() + ' ' + mk(w[len(role):].split(' ')[0]))
        amt = next((w for w in who if w.startswith(('채권최고액', '전세금', '임차보증금', '청구금액'))), '')
        st = '<span style="color:#E00;font-weight:700"> [말소]</span>' if r['x'] else ''
        return f'<div class="cd"><div class="t"><b>{E(r["no"])}</b> {E(r["purpose"].replace(chr(10), " · "))}{st}</div><div class="s">접수 {E(r["recv"])} · 원인 {E(r["cause"])}</div>' + \
               (f'<div class="s">{E(amt)}</div>' if amt else '') + (f'<div class="s">{E(nm)} ******-*******</div>' if nm else '') + '</div>'
    g, e = list(c['gap']), list(c['eul'])
    if rev: g, e = g[::-1], e[::-1]
    return f"""<html><head><meta charset="utf-8"><style>body{{margin:0;font-family:{FONT};background:#F6F7F9;width:412px}}
.sb{{height:28px;display:flex;justify-content:space-between;padding:4px 14px;font-size:13px;background:#fff}}.ap{{background:#FF7E36;color:#fff;padding:12px 14px;font-size:17px;font-weight:700;display:flex;justify-content:space-between}}
.ap small{{font-size:13px;background:rgba(255,255,255,.25);border-radius:10px;padding:1px 8px}}.wm{{position:fixed;top:300px;left:-40px;font-size:64px;font-weight:800;color:rgba(255,126,54,.16);transform:rotate(-35deg);white-space:nowrap;z-index:9}}
h3{{margin:14px 14px 6px;font-size:16px}}.cd{{background:#fff;margin:6px 12px;border-radius:12px;padding:10px 12px}}.cd .t{{font-size:15px}}.cd .s{{font-size:13px;color:#4E5968;margin-top:3px}}
.pg{{text-align:center;color:#8B95A1;font-size:12px;margin:10px}}.bt{{position:fixed;bottom:0;left:0;width:412px;display:flex;gap:8px;padding:10px 12px;background:#fff;box-sizing:border-box}}.bt div{{flex:1;text-align:center;background:#FF7E36;color:#fff;border-radius:10px;padding:12px;font-weight:700}}.bt div.q{{background:#F2F4F6;color:#333}}</style></head>
<body><div class="sb"><span>15:02</span><span>LTE 87%</span></div><div class="ap"><span>← 등기부 열람</span><small>3 / 5</small></div><div class="wm">예시마켓 열람용 무단배포금지</div>
<div style="margin:10px 14px;font-size:13px;color:#4E5968">{E(c['addr'])}<br>등기사항전부증명서(말소사항 포함) · 열람일시 {ASOF}</div>
<h3>【 갑 구 】 소유권에 관한 사항</h3>{''.join(card(r) for r in g)}<div class="pg">{pg[0]}/{pg[1]}</div>
<h3>【 을 구 】 소유권 이외의 권리에 관한 사항</h3>{''.join(card(r) for r in e) or '<div class="cd">기록사항 없음</div>'}<div class="pg">{pg[1]}/{pg[1]}</div>
<div style="height:90px"></div><div class="bt"><div class="q">공유하기</div><div class="q">PDF 저장</div><div>집주인 확인 12건</div></div></body></html>"""

# ---------- 사진 효과 ----------
def bg_paper(im, pad=0.08, color=(92, 78, 64)):
    w, h = im.size; W, H = int(w * (1 + 2 * pad)), int(h * (1 + 2 * pad))
    b = Image.new('RGB', (W, H), color); b.paste(im, (int(w * pad), int(h * pad))); return b
def persp(im, k=0.04):
    w, h = im.size
    return im.transform((w, h), Image.QUAD, (int(w * k), 0, 0, h, w, h - int(h * k * .5), w - int(w * k * .3), int(h * k)), Image.BICUBIC, fillcolor=(92, 78, 64))
def noise(im, s=6, seed=1):
    a = np.asarray(im).astype(np.int16); rng = np.random.default_rng(seed); a = a + rng.normal(0, s, a.shape).astype(np.int16)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def shade(im, lo=.55):   # 한쪽이 어두운 그림자(위→아래)
    w, h = im.size; g = np.linspace(1.0, lo, h)[:, None, None]; a = np.asarray(im).astype(np.float32) * g
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def glare(im, cx=.62, cy=.38, r=.22):
    w, h = im.size; y, x = np.ogrid[:h, :w]; d = np.sqrt(((x - cx * w) / (r * w)) ** 2 + ((y - cy * h) / (r * h * .7)) ** 2)
    m = np.clip(1.15 - d, 0, 1)[:, :, None] ** 1.4; a = np.asarray(im).astype(np.float32); a = a + (255 - a) * m * 0.93
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def photo(im, mode, seed=1):
    im = im.convert('RGB')
    if mode == 'photo-ok': im = noise(ImageEnhance.Brightness(bg_paper(im, .04)).enhance(.92), 4, seed)
    elif mode == 'photo-tilt': im = noise(persp(bg_paper(im, .06).rotate(7, expand=True, resample=Image.BICUBIC, fillcolor=(92, 78, 64)), .05), 5, seed)
    elif mode == 'photo-dark': im = noise(ImageEnhance.Contrast(ImageEnhance.Brightness(shade(bg_paper(im, .04), .5)).enhance(.55)).enhance(.8), 9, seed)
    elif mode == 'photo-glare': im = noise(glare(bg_paper(im, .04)), 4, seed)
    elif mode == 'photo-crop': w, h = im.size; im = noise(bg_paper(im.crop((0, 0, w, int(h * .7))), .03), 4, seed)
    elif mode == 'photo-pages': im = noise(ImageEnhance.Brightness(bg_paper(im, .05).rotate(-2.5, expand=True, resample=Image.BICUBIC, fillcolor=(92, 78, 64))).enhance(.88), 5, seed)
    im = im.filter(ImageFilter.GaussianBlur(.6))
    sc = 3000 / max(im.size); im = im.resize((int(im.size[0] * sc), int(im.size[1] * sc)), Image.LANCZOS)   # 휴대폰 1,200만 화소 정도
    return im

def viewer_shots(pages, out):
    """휴대폰 PDF 보기 화면 캡처: 1080×2340, 상태줄·앱 막대·아래 버튼, 쪽을 화면 너비에 맞추고 한 장에 쪽 경계가 보이게 이어 붙임"""
    W, H = 1080, 2340; strip = []
    for p in pages: s = W / p.width; strip.append(p.resize((W, int(p.height * s)), Image.LANCZOS))
    tall = Image.new('RGB', (W, sum(x.height + 24 for x in strip)), (82, 86, 89)); y = 0
    for x in strip: tall.paste(x, (0, y)); y += x.height + 24
    f = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 34)
    files, top, body = [], 150, H - 150 - 170
    for i, y0 in enumerate(range(0, tall.height, int(body * .9))):
        im = Image.new('RGB', (W, H), (255, 255, 255)); im.paste(tall.crop((0, y0, W, min(tall.height, y0 + body))), (0, top))
        d = ImageDraw.Draw(im); d.rectangle((0, 0, W, 60), fill=(0, 0, 0)); d.text((30, 8), '15:02', fill='white', font=f); d.text((W - 200, 8), '5G 64%', fill='white', font=f)
        d.rectangle((0, 60, W, top), fill=(32, 33, 36)); d.text((30, 78), '← 등기사항증명서.pdf', fill='white', font=f); d.text((W - 160, 78), f'{min(len(pages), 1 + y0 // max(1, strip[0].height))} / {len(pages)}', fill='white', font=f)
        d.rectangle((0, H - 170, W, H), fill=(32, 33, 36)); [d.text((80 + k * 330, H - 120), t, fill='white', font=f) for k, t in enumerate(['공유', '인쇄', '편집'])]
        fn = os.path.join(out, f'p{i + 1:02d}.png'); im.save(fn); files.append(fn)
        if y0 + body >= tall.height: break
    return files

def raster(pdf, out, dpi=200):
    for f in glob.glob(os.path.join(out, 'pg-*.png')): os.remove(f)
    subprocess.run(['pdftoppm', '-r', str(dpi), '-png', pdf, os.path.join(out, 'pg')], check=True)
    return [Image.open(f) for f in sorted(glob.glob(os.path.join(out, 'pg-*.png')))]

def main():
    man = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
        pg = b.new_page()
        for c in C.CASES:
            if ONLY and c['id'] not in ONLY: continue
            d = os.path.join(OUT, c['id']); os.makedirs(d, exist_ok=True)
            src = contract_html() if c['kind'] == 'contract' else ledger_html() if c['kind'] == 'ledger' else iros_html(c)
            pg.set_content(src); pg.wait_for_timeout(150)
            pdf = os.path.join(d, 'reg.pdf')
            pg.pdf(path=pdf, format='A4', print_background=True, display_header_footer=c['kind'] not in ('contract', 'ledger'), header_template=HEADT, footer_template=FOOT,
                   margin={'top': '16mm', 'bottom': '18mm', 'left': '12mm', 'right': '12mm'})
            pages = raster(pdf, d)
            for form in c['forms']:
                fd = os.path.join(d, form); os.makedirs(fd, exist_ok=True)
                for f in glob.glob(os.path.join(fd, '*')): os.remove(f)
                if form == 'pdf': files = [pdf]
                elif form == 'pdf-wide':
                    pg.set_content(iros_html(c, wide=True)); pg.wait_for_timeout(150); fn = os.path.join(fd, 'reg-wide.pdf')
                    pg.pdf(path=fn, format='A4', print_background=True, display_header_footer=True, header_template=HEADT, footer_template=FOOT, margin={'top': '16mm', 'bottom': '18mm', 'left': '12mm', 'right': '12mm'}); files = [fn]
                elif form == 'scan':
                    fn = os.path.join(fd, 'scan.pdf'); ims = [noise(x.convert('RGB').convert('L').convert('RGB'), 3, i) for i, x in enumerate(pages)]
                    ims[0].save(fn, save_all=True, append_images=ims[1:], resolution=200); files = [fn]
                elif form.startswith('photo'):
                    use = pages if form in ('photo-pages', 'photo-ok', 'photo-crop') or len(pages) == 1 else pages
                    files = []
                    for i, x in enumerate(use):
                        im = photo(x, form, seed=i + 1)
                        if form == 'photo-crop' and i < len(use) - 1: im = photo(x, 'photo-ok', seed=i + 1)   # 마지막 쪽만 잘림
                        fn = os.path.join(fd, f'IMG_2026122{8}_{140000 + i:06d}.jpg'); im.save(fn, quality=82); files.append(fn)
                elif form == 'shot-viewer': files = viewer_shots(pages, fd)
                elif form in ('shot-recon', 'shot-recon-rev'):
                    rp = b.new_page(viewport={'width': 412, 'height': 891}, device_scale_factor=2.625)
                    rp.set_content(recon_html(c, rev=form.endswith('rev'))); rp.wait_for_timeout(150)
                    tot = rp.evaluate('document.body.scrollHeight'); files = []
                    for i, y in enumerate(range(0, max(1, tot - 100), 760)):   # 화면 한 장씩 스크롤 캡처(겹침 130px)
                        rp.evaluate(f'window.scrollTo(0,{y})'); fn = os.path.join(fd, f'Screenshot_20261228-1502{i:02d}.png'); rp.screenshot(path=fn); files.append(fn)
                        if y + 891 >= tot: break
                    rp.close()
                man.append({'case': c['id'], 'form': form, 'files': [os.path.relpath(f, OUT) for f in files]})
                print(c['id'], form, len(files), flush=True)
        b.close()
    old = json.load(open(os.path.join(OUT, 'manifest.json'))) if ONLY and os.path.exists(os.path.join(OUT, 'manifest.json')) else []
    keep = [m for m in old if m['case'] not in ONLY] if ONLY else []
    json.dump(keep + man, open(os.path.join(OUT, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
