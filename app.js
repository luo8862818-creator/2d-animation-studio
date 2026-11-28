(() => {
  const svg = document.getElementById("film");
  const playButton = document.getElementById("play-button");
  const restartButton = document.getElementById("restart-button");
  const timeline = document.getElementById("timeline");
  const caption = document.getElementById("caption");
  const currentTimeLabel = document.getElementById("current-time");
  const totalTimeLabel = document.getElementById("total-time");

  if (!svg || !playButton || !timeline) return;

  const DURATION = 24;
  const captions = [
    { start: 0, end: 4.1, text: "小熊每天出门，总会带着两把伞。" },
    { start: 4.1, end: 8.2, text: "它相信，另一把伞总会等到需要它的人。" },
    { start: 8.2, end: 13.1, text: "雨夜里，它遇见了一只无处躲雨的小鸟。" },
    { start: 13.1, end: 18.1, text: "于是，小熊把那把伞，轻轻送给了它。" },
    { start: 18.1, end: 21.4, text: "第二天清晨，门口多了一份小小的心意。" },
    { start: 21.4, end: 24.1, text: "原来，温柔真的会绕一圈回来。" }
  ];

  let playing = false;
  let frameRequest = 0;

  function formatTime(seconds) {
    const safe = Math.max(0, Math.min(DURATION, seconds));
    const whole = Math.floor(safe);
    const minutes = Math.floor(whole / 60);
    const secondsPart = whole % 60;
    return String(minutes).padStart(2, "0") + ":" + String(secondsPart).padStart(2, "0");
  }

  function currentCaption(time) {
    const found = captions.find((item) => time >= item.start && time < item.end);
    return found ? found.text : captions[captions.length - 1].text;
  }

  function setPlayButton(isPlaying) {
    const icon = playButton.querySelector(".button-icon");
    const label = playButton.querySelector("span:last-child");
    if (icon) icon.textContent = isPlaying ? "Ⅱ" : "▶";
    if (label) label.textContent = isPlaying ? "暂停动画" : "播放动画";
    playButton.setAttribute("aria-label", isPlaying ? "暂停动画" : "播放动画");
  }

  function update() {
    const time = Math.min(DURATION, Math.max(0, svg.getCurrentTime()));
    timeline.value = String(time);
    currentTimeLabel.textContent = formatTime(time);
    totalTimeLabel.textContent = formatTime(DURATION);
    caption.textContent = currentCaption(time);

    if (playing && time >= DURATION - 0.03) {
      svg.pauseAnimations();
      playing = false;
      setPlayButton(false);
      const label = playButton.querySelector("span:last-child");
      if (label) label.textContent = "重新播放";
    }

    frameRequest = window.requestAnimationFrame(update);
  }

  function play() {
    if (svg.getCurrentTime() >= DURATION - 0.03) svg.setCurrentTime(0);
    svg.unpauseAnimations();
    playing = true;
    setPlayButton(true);
  }

  function pause() {
    svg.pauseAnimations();
    playing = false;
    setPlayButton(false);
  }

  function restart() {
    svg.pauseAnimations();
    svg.setCurrentTime(0);
    playing = false;
    setPlayButton(false);
    svg.unpauseAnimations();
    playing = true;
    setPlayButton(true);
  }

  playButton.addEventListener("click", () => {
    if (playing) pause();
    else play();
  });

  restartButton.addEventListener("click", restart);

  timeline.addEventListener("input", () => {
    const wasPlaying = playing;
    svg.setCurrentTime(Number(timeline.value));
    if (wasPlaying) svg.unpauseAnimations();
    else svg.pauseAnimations();
  });

  window.addEventListener("keydown", (event) => {
    const tag = event.target && event.target.tagName;
    if (event.code === "Space" && tag !== "INPUT" && tag !== "BUTTON") {
      event.preventDefault();
      if (playing) pause();
      else play();
    }
  });

  svg.pauseAnimations();
  svg.setCurrentTime(0);
  setPlayButton(false);
  totalTimeLabel.textContent = formatTime(DURATION);
  frameRequest = window.requestAnimationFrame(update);

  window.addEventListener("pagehide", () => {
    if (frameRequest) window.cancelAnimationFrame(frameRequest);
  });
})();
