#!/usr/bin/env node
/* engine #416: 공공데이터포털 표준데이터(전국공인중개사사무소)·등록현황 파일 '내려받기' 방식 확인(키 없는 공개 파일). 결과는 로그에만. curl(재시도) 사용 */
'use strict';
const { execFileSync } = require('child_process');
const curl = (args) => { try { return execFileSync('curl', ['-sSL', '--retry', '6', '--retry-all-errors', '--retry-delay', '4', '-m', '90', '-A', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120'].concat(args), { maxBuffer: 256 << 20 }).toString('utf8'); } catch (e) { return 'ERR ' + String(e.message).slice(0, 200); } };
const B = 'https://www.data.go.kr';
const js = curl([B + '/js/biz/mvc/std/std-download-manager.js']);
const a = js.indexOf('async getHeader'), b = js.indexOf('async generateCsv');
console.log('== getHeader', js.slice(a, a + 2500)); console.log('== generateCsv', js.slice(b, b + 3500));
const c = js.indexOf('preProcessDataParam('); console.log('== preProcess', js.slice(js.indexOf('preProcessDataParam(header)', c + 10) > 0 ? js.lastIndexOf('preProcessDataParam') : c, js.lastIndexOf('preProcessDataParam') + 2500));
console.log('== columList', curl([B + '/download/columList.json?pk=15107745']).slice(0, 2500));
console.log('== standard.json', curl([B + '/download/standard.json?publicDataPk=15107745']).slice(0, 1500));
console.log('== selectFileDataDownload', curl(['-X', 'POST', '-d', 'publicDataDetailPk=uddi:fec486df-cac3-4f90-8a0d-f87a694112f9&publicDataPk=15063946&atchFileId=&fileDetailSn=1&publicDataTyCode=PR0051', B + '/tcs/dss/selectFileDataDownload.do']).slice(0, 1500));
