# 공개 저장소에 올리는 평가 보고서·표본의 실제 지번·호수·사업자 정보·이메일 가리기(공통 규칙: 실지번·개인정보 커밋 금지)
# 쓰는 법: python3 mask.py 파일...   (제자리 수정) · 다른 스크립트는 from mask import mask
import re, sys
DATE = re.compile(r'\d{4}-\d{2}-\d{2}')
def mask(t):
  keep = {}
  def hold(m): k = f'\x00{len(keep)}\x00'; keep[k] = m.group(0); return k
  t = DATE.sub(hold, t)
  t = re.sub(r'[^\n|]*(사업자\s*등록|사업자번호|통신판매업|대표자\s*[:：]|대표\s*[:：])[^\n|]*', '○', t)        # 사업자 정보 줄
  t = re.sub(r'[\w.+-]+@[\w-]+\.[\w.]+', '○@○', t)                                                       # 이메일
  t = re.sub(r'(산\s*)?\d{1,5}\s*-\s*\d{1,5}(\s*번지)?', '○', t)                                          # 1126-45 · 산 12-3
  t = re.sub(r'\d{1,5}\s*번지', '○번지', t)
  t = re.sub(r'([가-힣]{1,6}(?:동|가|리|로|길))\s+\d{1,5}(?=\s*[·,)\]\n|›]|\s*$|\s+[가-힣])(?!\s*(건|곳|층|호|㎡|평|년|개|명|세대|%|원|만|억|분|m|위))', r'\1 ○', t)   # 흥인동 156
  t = re.sub(r'\d{1,4}\s*동\s*\d{1,4}\s*호|\d{3,4}\s*호(?!선)', '○호', t)                                   # 101동 1203호
  for k, v in keep.items(): t = t.replace(k, v)
  return t
if __name__ == '__main__':
  for f in sys.argv[1:]:
    s = open(f, encoding='utf-8').read(); m = mask(s)
    if m != s: open(f, 'w', encoding='utf-8').write(m); print('가림', f, len(s) - len(m))
