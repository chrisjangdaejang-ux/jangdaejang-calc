'use strict';
// #347 거래량 해석기 자체 시험: 17개 시도명 × 20가지 표현. 실제 데이터 조회·AI 답변 시험은 아님.
const path = require('path');
const V = require(process.argv[2] ? path.resolve(process.argv[2]) : '../assets/volume-core.js');
const regions = ['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'];
const cases = [
 ['구분상가 거래량','shop'],['집합상가 매매 거래량','shop'],
 ['건물 말고 구분상가 거래량','shop'],['건물이 아니고 구분상가 최근 거래량','shop'],
 ['구분상가가 아니라 일반건물 거래량','building'],['상가말고통건물거래량','building'],
 ['상가는 빼고 통건물 거래 건수','building'],['토지 말고 건물 거래량','building'],
 ['건물 말고 토지 거래량','land'],['건물의 대지면적별 거래량','building'],
 ['아파트 단지 내 구분상가 거래량','shop'],['단지상가 거래량','shop'],
 ['공장 건물 거래량','factory'],['창고 건물 거래량','factory'],['오피스텔 건물 거래량','off'],
 ['아파트 거래량','apt'],['다가구 전월세 거래량','house_rent'],['분양권 거래량','bunyang'],
 ['상가 월세 거래량',''],['건물 최저가 순위','']
];
let passed=0, failed=0;const samples=new Map();
for (const region of regions) for (const [q,want] of cases) {
 const got=V.kindOf(region+' '+q);
 if(got===want) passed++; else {failed++; samples.set(q,{want,got});}
}
for(const [q,v] of samples) console.log('FAIL',q,v);
console.log('volume-kind-347:',passed+'/'+(passed+failed));
process.exitCode=failed?1:0;
