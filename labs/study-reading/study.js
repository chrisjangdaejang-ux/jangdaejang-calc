"use strict";

const study = {
  source: "화면 검토용 합성 자료",
  asOf: "2026-12-05",
  observations: [
    { quarter: "2025년 4분기", complexes: 36, gap: 32 },
    { quarter: "2026년 1분기", complexes: 39, gap: 35 },
    { quarter: "2026년 2분기", complexes: 42, gap: 38 }
  ]
};
const observations = study.observations;
const latest = observations.at(-1);
document.querySelector("#headline").textContent =
  `가상 표본에서 84㎡대 가격은 59㎡대보다 ${latest.gap}% 높았어요.`;
document.querySelector("#coverage").textContent =
  `${latest.quarter} · 같은 단지 ${latest.complexes}곳 비교`;
document.querySelector("#source").textContent = `${study.source} · ${study.asOf} 기준`;

for (const observation of observations) {
  const item = document.createElement("li");
  const label = document.createElement("span");
  label.textContent = observation.quarter;
  const bar = document.createElement("span");
  bar.className = "bar";
  bar.setAttribute("aria-hidden", "true");
  bar.style.setProperty("--gap", `${observation.gap * 2}%`);
  const value = document.createElement("strong");
  value.textContent = `+${observation.gap}%`;
  item.append(label, bar, value);
  document.querySelector("#chart").append(item);

  const row = document.createElement("tr");
  for (const text of [observation.quarter, observation.complexes, value.textContent]) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.append(cell);
  }
  document.querySelector("#rows").append(row);
}

document.querySelector("#download").addEventListener("click", () => {
  const csv = ["계약 분기,비교 단지 수,가격 차이(%),자료 유형",
    ...observations.map(({ quarter, complexes, gap }) =>
      `${quarter},${complexes},${gap},가상 표본`)].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "synthetic-size-gap.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
