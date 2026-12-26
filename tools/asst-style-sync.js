/* 답 구성 규칙(assets/asst-style.js) → 서버 v2 지시문 칸(tools/agent-backend.gs 의 LLM_V2_STYLE) 만들기
   쓰는 법: node tools/asst-style-sync.js --write (고치기) · node tools/asst-style-sync.js (같은지 확인만 — 다르면 종료 코드 1)
   규칙은 asst-style.js 한 곳에서만 고친다(서버 칸은 손으로 고치지 않음). */
const fs = require('fs'), path = require('path');
const GS = path.join(__dirname, 'agent-backend.gs'), S = require('../assets/asst-style.js');
const BEGIN = '/* asst-style:begin — assets/asst-style.js 에서 만든 칸(손으로 고치지 않음 · node tools/asst-style-sync.js --write) */', END = '/* asst-style:end */';
function block() { return [BEGIN, 'const LLM_V2_STYLE = [', S.sysLines().map(l => '  ' + JSON.stringify(l)).join(',\n'), '];', END].join('\n'); }
function current(src) { const i = src.indexOf(BEGIN), j = src.indexOf(END); return i >= 0 && j > i ? src.slice(i, j + END.length) : null; }
if (require.main === module) {
  const src = fs.readFileSync(GS, 'utf8'), cur = current(src), want = block();
  if (process.argv.includes('--write')) {
    if (!cur) { console.error('agent-backend.gs 에 asst-style:begin~end 칸이 없어요'); process.exit(1); }
    if (cur !== want) fs.writeFileSync(GS, src.replace(cur, want)); console.log(cur === want ? '이미 같아요' : '고쳤어요');
  } else { if (cur !== want) { console.error('서버 칸이 asst-style.js 와 달라요 — node tools/asst-style-sync.js --write'); process.exit(1); } console.log('같아요'); }
}
module.exports = { block, current, BEGIN, END };
