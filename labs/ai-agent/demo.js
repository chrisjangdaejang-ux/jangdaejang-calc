"use strict";

const answers = {
  rent: {
    short: "관심 지역의 전세 거래와 출퇴근 경로를 먼저 살펴봐요.",
    detail: "관심 지역의 전세 거래를 같은 면적대로 비교하고, 출발 시간과 환승을 맞춰 출퇴근 경로를 살펴봐요. 계약 전에는 등기사항과 보증 가입 조건을 따로 확인해요."
  },
  report: {
    short: "비교 거래와 기준일을 담은 손님용 보고서 초안을 준비해요.",
    detail: "같은 면적대의 신고 거래와 비교 기간을 표에 담고, 취소·정정과 거래가 적은 기간을 표시해요. 받은 자료와 비교 범위를 확인한 뒤 손님에게 보여 줄 초안으로 쓸 수 있어요."
  }
};

const form = document.querySelector("form");
const synth = window.speechSynthesis;
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (synth) synth.cancel();
  const scenario = document.querySelector("#scenario").value;
  const style = document.querySelector("#style").value;
  const response = answers[scenario][style];
  document.querySelector("#response").textContent = response;
  const state = document.querySelector("#voice-state");
  state.textContent = "";
  document.querySelector("#answer").hidden = false;

  if (document.querySelector("#voice").value === "local") {
    const localVoice = synth && synth.getVoices().find((voice) =>
      voice.localService && /^ko(?:-|$)/i.test(voice.lang));
    if (!localVoice || !window.SpeechSynthesisUtterance) {
      state.textContent = "이 기기의 한국어 읽기를 사용할 수 없어 글로 보여 드려요.";
      return;
    }
    const utterance = new SpeechSynthesisUtterance(response);
    utterance.voice = localVoice;
    utterance.lang = localVoice.lang;
    synth.speak(utterance);
  }
});
