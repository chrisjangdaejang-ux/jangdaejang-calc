# 지도 종류 칩 → 동 카드 화면 대조(ChatGPT #797 8094335469 반례: 통건물 지도 역삼동 검색 179건인데 동 카드 거래 목록 686건·구분상가 섞임)
# 운영 화면을 실제로 눌러 봄: map/?kd=bld&bty=(c 구분상가 | g 통건물 | f 공장·창고) → 동 이름 검색 → 첫 결과 → 동 카드
# 통과 조건: ① 카드 거래 목록 건수 = 검색 결과 건수(같은 종류·같은 3년) ② 목록 줄에 다른 종류(통건물 지도에 '구분상가' 줄 등)가 없음
# ③ 카드 요약의 그 종류 칸이 '거래 없음'인데 목록에 그 종류가 있지 않음
# 쓰는 법: python3 screens_map.py scr_map.json   → 결과 표 출력 + json
import asyncio, json, re, sys
from playwright.async_api import async_playwright
B = 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/'
CASES = [('g', '역삼동', '서울 강남구'), ('c', '역삼동', '서울 강남구'), ('g', '우동', '부산 해운대구'), ('g', '봉명동', '대전 유성구'),
         ('c', '둔산동', '대전 서구'), ('g', '동성로', '대구 중구'), ('f', '성수동', '서울 성동구'), ('f', '남동구 고잔동', '인천 남동구'),
         ('g', '서면', '부산 부산진구'), ('c', '인계동', '경기 수원시')]
TYN = {'c': '구분상가', 'g': '통건물', 'f': '공장'}
async def one(b, ty, dong, sgg):
  pg = await b.new_page(viewport={'width': 1440, 'height': 900}, locale='ko-KR'); r = {'ty': ty, 'dong': dong, 'sgg': sgg}
  try:
    await pg.goto(B + 'map/?kd=bld&bty=' + ty, wait_until='domcontentloaded', timeout=60000); await pg.wait_for_timeout(6000)
    await pg.fill('#q', dong); await pg.wait_for_timeout(4500)
    sres = await pg.evaluate("()=>{const s=document.querySelector('#sres');return s?s.innerText:''}"); r['search'] = sres[:300]
    m = re.search(r'최근 3년\s*([\d,]+)건', sres); r['search_n'] = int(m.group(1).replace(',', '')) if m else None
    items = await pg.query_selector_all('#sres button, #sres a, #sres li, #sres [data-i]')
    if not items: r['err'] = '검색 결과 없음'; return r
    await items[0].click(); await pg.wait_for_timeout(7000)
    card = await pg.evaluate("()=>[...document.querySelectorAll('.card,.sheet,#card,#sheet,[role=dialog]')].map(e=>e.innerText).filter(t=>t&&t.includes('거래')).sort((a,b)=>b.length-a.length)[0]||''")
    r['card'] = card[:4000]
    m = re.search(r'\n([\d,]+)건 · \d{4}\.\d\d\.\d\d ~', card); r['list_n'] = int(m.group(1).replace(',', '')) if m else None
    rows = re.findall(r'\n\d{4}\.\d\d\.\d\d · (구분상가|통건물|공장[^ ·]*|창고[^ ·]*)', card); r['row_kinds'] = sorted(set(rows))
    other = [k for k in set(rows) if not k.startswith(TYN[ty][:2])]
    bad = []
    if r['search_n'] is not None and r['list_n'] is not None and r['search_n'] != r['list_n']: bad.append(f"검색 {r['search_n']}건 ≠ 카드 목록 {r['list_n']}건")
    if other: bad.append('다른 종류 섞임(' + ','.join(sorted(other)) + ')')
    for k, nm in (('c', '구분상가·사무실'), ('g', '통건물')):
      if re.search(re.escape(nm) + r'\n최근 3년 거래 없음', card) and any(x.startswith(TYN[k]) for x in rows): bad.append(f'요약 {nm} 거래 없음인데 목록에 있음')
    r['ok'] = not bad and r['list_n'] is not None; r['why'] = bad or ([] if r['list_n'] is not None else ['카드 목록 건수 못 읽음'])
  except Exception as e: r['err'] = str(e)[:150]; r['ok'] = False; r['why'] = ['열기 실패']
  finally: await pg.close()
  return r
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(); out = []
    for c in CASES: out.append(await one(b, *c)); x = out[-1]; print(('통과' if x.get('ok') else '실패'), TYN[x['ty']], x['sgg'], x['dong'], '검색', x.get('search_n'), '· 카드', x.get('list_n'), '·', '; '.join(x.get('why') or []), x.get('err', ''), flush=True)
    await b.close()
  json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'scr_map.json', 'w'), ensure_ascii=False, indent=1)
  print('지도 화면 대조', sum(bool(x.get('ok')) for x in out), '/', len(out))
asyncio.run(main())
