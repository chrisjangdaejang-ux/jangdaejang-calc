/* 시험 실행용 가지 전용 — 병합 금지. 이름 누르기 전국 시험만 돌리고 늘 실패(종료 1)로 끝내, 이 가지가 합격으로 보이지 않게 함 */
require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'name-links-screen-test.js'), '--sec=292', ...["--mode=detail","--sd=11680,47760,28720,50110","--skip=0"]], { stdio: 'inherit', env: Object.assign({}, process.env, { NL_PAR: '8' }) });
console.log('시험 실행용 — 합격 아님'); process.exit(1);
