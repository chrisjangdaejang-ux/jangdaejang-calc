# -*- coding: utf-8 -*-
"""등기부 서류 올리기 형태별 시험 — 실제 브라우저(Chrome)에서 기기 안 판독(pdf.js·tesseract)을 돌려 parseText 입력 글자를 모으고 채점해요.
사용: python3 tools/reg-variants/make.py /tmp/rv  →  python3 tools/reg-variants/run.py /tmp/rv [경우,경우…]
  · 결과: /tmp/rv/result.json(+표) · tools/reg-variants/fixtures/<경우>.<형태>.json(가상 데이터 판독 글자 — CI 회귀 시험 tools/reg-variants-test.js 가 다시 채점)
  · 파일은 이 컴퓨터 안 작은 웹 서버(127.0.0.1)로만 화면에 넘겨요. 서버·외부 AI 로 보내지 않아요. CI 에는 넣지 않음(OCR 이 오래 걸림)."""
import sys, os, json, subprocess, threading, tempfile, http.server, functools, socketserver
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.abspath(sys.argv[1]); ONLY = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
FXD = os.path.join(HERE, 'fixtures'); os.makedirs(FXD, exist_ok=True)
man = json.load(open(os.path.join(OUT, 'manifest.json')))
srv = tempfile.mkdtemp(); os.symlink(ROOT, os.path.join(srv, 'repo')); os.symlink(OUT, os.path.join(srv, 'out'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.js': 'text/javascript'}
httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=srv)); PORT = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/repo/tools/reg-variants/harness.html'

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    ctx = b.new_context(viewport={'width': 412, 'height': 900})
    for m in man:
        if ONLY and m['case'] not in ONLY: continue
        pg = ctx.new_page(); pg.goto(URL); pg.evaluate('mountA()')
        files = [os.path.join(OUT, f) for f in m['files']]
        pg.set_input_files('[data-ru-file]', files)
        try:
            pg.wait_for_function("() => { const s = stateA(); return !s.busy && (s.err || s.apply || LOG.reg); }", timeout=600000, polling=500)
        except Exception as e:
            print('시간 초과', m['case'], m['form'], flush=True)
        st = pg.evaluate('stateA()'); log = pg.evaluate('({parse: LOG.parse, stat: LOG.stat, ocr: LOG.ocr.length})')
        last = log['parse'][-1] if log['parse'] else None
        early = None if last else next((s.replace('regup_err_', '') for s in log['stat'] if s and s.startswith('regup_err_')), 'none')
        a = {'text': last['text'], 'o': last['o'], 'ocr': log['ocr'] > 0} if last else {'early': early}
        a['real'] = {'err': next((s.replace('regup_err_', '') for s in log['stat'] if s and s.startswith('regup_err_') and s != 'regup_err_partial'), None), 'apply': st['apply'], 'shown': bool(pg.evaluate('!!LOG.reg'))}
        bb = pg.evaluate('urls => runB(urls)', [f'/out/{f}' for f in m['files']])
        fx = {'case': m['case'], 'form': m['form'], 'files': [os.path.basename(f) for f in m['files']], 'a': a, 'b': bb}
        json.dump(fx, open(os.path.join(FXD, f"{m['case']}.{m['form']}.json"), 'w'), ensure_ascii=False, indent=0)
        print(m['case'], m['form'], 'A:', a.get('real'), 'B:', bb['type'], 'ocr', log['ocr'], flush=True)
        pg.close()
    b.close()
httpd.shutdown()
r = subprocess.run(['node', os.path.join(HERE, 'report.js'), OUT] + ([','.join(ONLY)] if ONLY else []), capture_output=True, text=True)
print(r.stdout[-6000:], r.stderr[-2000:])
