(() => {
  "use strict";

  const DURATION = 30;
  const FPS = 30;
  const svg = document.getElementById("film");
  const stage = document.getElementById("stage");
  const playButton = document.getElementById("play-button");
  const restartButton = document.getElementById("restart-button");
  const timeline = document.getElementById("timeline");
  const caption = document.getElementById("caption");
  const currentTimeLabel = document.getElementById("current-time");
  const totalTimeLabel = document.getElementById("total-time");

  if (!svg || !stage || !playButton || !timeline) return;

  const $ = (id) => document.getElementById(id);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (value) => {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  };

  function sample(frames, time) {
    if (time <= frames[0].t) return { ...frames[0] };
    for (let i = 0; i < frames.length - 1; i += 1) {
      const a = frames[i];
      const b = frames[i + 1];
      if (time <= b.t) {
        const p = smooth((time - a.t) / (b.t - a.t));
        const value = { t: time };
        Object.keys(a).forEach((key) => {
          if (key !== "t") value[key] = a[key] + (b[key] - a[key]) * p;
        });
        return value;
      }
    }
    return { ...frames[frames.length - 1] };
  }

  const cameraFrames = [
    { t: 0, x: 0, y: 0, s: 1 },
    { t: 4.4, x: 0, y: 0, s: 1 },
    { t: 5.4, x: -86, y: -45, s: 1.13 },
    { t: 8.2, x: -145, y: -75, s: 1.22 },
    { t: 11.2, x: -128, y: -66, s: 1.2 },
    { t: 15.8, x: -128, y: -66, s: 1.2 },
    { t: 17.8, x: 0, y: 0, s: 1 },
    { t: 20.4, x: -160, y: -175, s: 1.16 },
    { t: 25.8, x: -160, y: -175, s: 1.16 },
    { t: 28, x: 0, y: 0, s: 1 },
    { t: 30, x: 0, y: 0, s: 1 }
  ];

  const bearFrames = [
    { t: 0, x: 250, y: 585, s: 0.82 },
    { t: 4.5, x: 690, y: 585, s: 0.82 },
    { t: 10.8, x: 690, y: 585, s: 0.82 },
    { t: 12, x: 770, y: 585, s: 0.82 },
    { t: 17.2, x: 770, y: 585, s: 0.82 },
    { t: 20.2, x: 700, y: 585, s: 0.82 },
    { t: 30, x: 700, y: 585, s: 0.82 }
  ];

  const birdFrames = [
    { t: 0, x: 1010, y: 580, s: 0.85 },
    { t: 16.8, x: 1010, y: 580, s: 0.85 },
    { t: 20.2, x: 1050, y: 566, s: 0.78 },
    { t: 30, x: 1050, y: 566, s: 0.78 }
  ];

  const propFrames = [
    { t: 0, x: 740, y: 465, r: 12, s: 0.82 },
    { t: 8.1, x: 740, y: 465, r: 12, s: 0.82 },
    { t: 11.5, x: 825, y: 465, r: 5, s: 0.82 },
    { t: 13.8, x: 900, y: 470, r: 0, s: 0.82 },
    { t: 16.4, x: 900, y: 470, r: 0, s: 0.82 },
    { t: 17.2, x: 900, y: 470, r: 0, s: 0.82 }
  ];

  const handFrames = [
    { t: 0, x: 760, y: 465 },
    { t: 8.1, x: 760, y: 465 },
    { t: 11.5, x: 835, y: 465 },
    { t: 13.8, x: 900, y: 470 },
    { t: 15.2, x: 900, y: 470 },
    { t: 16.4, x: 780, y: 440 },
    { t: 17.2, x: 780, y: 440 }
  ];

  const captions = [
    { start: 0, end: 4.2, text: "雨夜，小熊撑着黄色的伞，慢慢走在回家路上。" },
    { start: 4.2, end: 7.4, text: "公交站旁，一只小鸟被雨淋得直发抖。" },
    { start: 7.4, end: 10.2, text: "小熊看了看自己，又看了看背上的备用伞。" },
    { start: 10.2, end: 15.8, text: "它把伞递过去，直到小鸟稳稳握住伞柄。" },
    { start: 15.8, end: 18.5, text: "这一次，雨没有落在小鸟身上。" },
    { start: 18.5, end: 21.3, text: "第二天清晨，小熊在门口发现了一份礼物。" },
    { start: 21.3, end: 25.6, text: "一把小小的伞，和一张写着谢谢的纸条。" },
    { start: 25.6, end: 30.1, text: "原来，善意会找到回家的路。" }
  ];

  const rain = Array.from(svg.querySelectorAll("[data-rain]"));
  let currentTime = 0;
  let playing = false;
  let rafId = 0;
  let startedAt = 0;
  let startOffset = 0;

  function opacity(id, value) {
    const node = $(id);
    if (node) node.setAttribute("opacity", String(clamp(value, 0, 1)));
  }

  function transform(id, value) {
    const node = $(id);
    if (!node) return;
    node.setAttribute("transform", value);
  }

  function formatTime(seconds) {
    const safe = Math.floor(clamp(seconds, 0, DURATION));
    return "00:" + String(safe).padStart(2, "0");
  }

  function fade(time, start, end, from, to) {
    if (time <= start) return from;
    if (time >= end) return to;
    return from + (to - from) * smooth((time - start) / (end - start));
  }

  function renderAt(time) {
    currentTime = clamp(time, 0, DURATION);

    const camera = sample(cameraFrames, currentTime);
    transform("camera", "translate(" + camera.x.toFixed(2) + " " + camera.y.toFixed(2) + ") scale(" + camera.s.toFixed(4) + ")");

    const bear = sample(bearFrames, currentTime);
    const bird = sample(birdFrames, currentTime);
    transform("bear-root", "translate(" + bear.x.toFixed(2) + " " + bear.y.toFixed(2) + ") scale(" + bear.s + ")");
    transform("bird-root", "translate(" + bird.x.toFixed(2) + " " + bird.y.toFixed(2) + ") scale(" + bird.s + ")");

    const walkAmount = 1 - smooth((currentTime - 3.6) / 1.1);
    const walkPhase = currentTime * 8.5;
    const legSwing = Math.sin(walkPhase) * 22 * walkAmount;
    transform("bear-leg-far", "translate(-27 -78) rotate(" + (-legSwing).toFixed(2) + ")");
    transform("bear-leg-near", "translate(22 -78) rotate(" + legSwing.toFixed(2) + ")");
    transform("bear-body", "translate(0 " + (Math.abs(Math.sin(walkPhase)) * 4.5 * walkAmount).toFixed(2) + ")");
    transform("bear-head", "translate(0 -255) rotate(" + sample([
      { t: 0, r: 0 }, { t: 4.5, r: 0 }, { t: 6.2, r: 13 },
      { t: 8.5, r: 9 }, { t: 11.5, r: 2 }, { t: 17, r: 0 },
      { t: 22, r: 10 }, { t: 26, r: 3 }, { t: 30, r: 0 }
    ], currentTime).r.toFixed(2) + ")");

    const birdShiver = currentTime < 14 ? Math.sin(currentTime * 17) * (1 - smooth((currentTime - 12.8) / 1.2)) * 3.5 : 0;
    transform("bird-root", "translate(" + bird.x.toFixed(2) + " " + bird.y.toFixed(2) + ") rotate(" + birdShiver.toFixed(2) + ") scale(" + bird.s + ")");
    const birdWingAngle = currentTime < 12.5 ? Math.sin(currentTime * 8) * 7 : (currentTime < 13.4 ? fade(currentTime, 12.5, 13.4, 7, -55) : (currentTime < 15.1 ? -55 : fade(currentTime, 15.1, 16.2, -55, 7)));
    transform("bird-wing", "translate(-24 -50) rotate(" + birdWingAngle.toFixed(2) + ")");

    const prop = sample(propFrames, currentTime);
    transform("spare-prop", "translate(" + prop.x.toFixed(2) + " " + prop.y.toFixed(2) + ") rotate(" + prop.r.toFixed(2) + ") scale(" + prop.s + ")");
    opacity("spare-back", 1 - fade(currentTime, 7.9, 8.35, 0, 1));
    opacity("spare-prop", fade(currentTime, 8.0, 8.45, 0, 1) * (1 - fade(currentTime, 16.6, 17.3, 0, 1)));
    opacity("folded-canopy", 1 - fade(currentTime, 13.1, 13.9, 0, 1));
    opacity("open-canopy", fade(currentTime, 13.1, 13.9, 0, 1) * (1 - fade(currentTime, 17.4, 18.2, 0, 1)));

    const hand = sample(handFrames, currentTime);
    const shoulderX = bear.x + 42 * bear.s;
    const shoulderY = bear.y - 174 * bear.s;
    const controlX = shoulderX + (hand.x - shoulderX) * 0.52;
    const controlY = shoulderY + (hand.y - shoulderY) * 0.22 - 10;
    const armPath = $("bear-reach-path");
    const armPaw = $("bear-reach-paw");
    if (armPath) armPath.setAttribute("d", "M" + shoulderX.toFixed(2) + " " + shoulderY.toFixed(2) + " Q" + controlX.toFixed(2) + " " + controlY.toFixed(2) + " " + hand.x.toFixed(2) + " " + hand.y.toFixed(2));
    if (armPaw) { armPaw.setAttribute("cx", String(hand.x)); armPaw.setAttribute("cy", String(hand.y)); }
    opacity("bear-reach-arm", fade(currentTime, 8.0, 8.8, 0, 1) * (1 - fade(currentTime, 15.2, 16.35, 0, 1)));

    const wingStartX = bird.x - 28 * bird.s;
    const wingStartY = bird.y - 48 * bird.s;
    const wingReach = fade(currentTime, 12.4, 13.4, 0, 1) * (1 - fade(currentTime, 15.2, 16.2, 0, 1));
    const wingEndX = wingStartX + (900 - wingStartX) * wingReach;
    const wingEndY = wingStartY + (470 - wingStartY) * wingReach;
    const wingControlX = (wingStartX + wingEndX) / 2 - 10;
    const wingControlY = Math.min(wingStartY, wingEndY) - 18;
    const birdPath = $("bird-reach-path");
    const birdPaw = $("bird-reach-paw");
    if (birdPath) birdPath.setAttribute("d", "M" + wingStartX.toFixed(2) + " " + wingStartY.toFixed(2) + " Q" + wingControlX.toFixed(2) + " " + wingControlY.toFixed(2) + " " + wingEndX.toFixed(2) + " " + wingEndY.toFixed(2));
    if (birdPaw) { birdPaw.setAttribute("cx", String(wingEndX)); birdPaw.setAttribute("cy", String(wingEndY)); }
    opacity("bird-reach-wing", wingReach);

    opacity("night-bg", 1 - fade(currentTime, 18.0, 19.6, 0, 1));
    opacity("morning-bg", fade(currentTime, 18.0, 19.6, 0, 1));
    opacity("rain-layer", 1 - fade(currentTime, 17.5, 19.0, 0, 1));
    opacity("yellow-umbrella", 1 - fade(currentTime, 17.8, 18.7, 0, 1));
    opacity("gift", fade(currentTime, 20.3, 21.2, 0, 1));
    transform("gift", "translate(665 560) scale(" + fade(currentTime, 20.3, 21.2, 0.72, 1).toFixed(3) + ")");

    const morningSmile = fade(currentTime, 21.2, 23.0, 0, 1);
    opacity("bear-smile", morningSmile);
    opacity("bear-eyes-open", 1);
    opacity("bear-eyes-closed", 0);
    opacity("bird-eye-open", 1);
    opacity("bird-eye-closed", 0);

    const blinkTimes = [3.1, 6.4, 9.6, 15.8, 22.4, 27.2];
    const blinking = blinkTimes.some((point) => Math.abs(currentTime - point) < 0.075);
    if (blinking) {
      opacity("bear-eyes-open", 0);
      opacity("bear-eyes-closed", 1);
    }
    if (Math.abs(currentTime - 16.8) < 0.09 || Math.abs(currentTime - 23.4) < 0.09) {
      opacity("bird-eye-open", 0);
      opacity("bird-eye-closed", 1);
    }

    rain.forEach((drop) => {
      const x = Number(drop.dataset.x);
      const y = Number(drop.dataset.y);
      const speed = Number(drop.dataset.speed);
      const phase = Number(drop.dataset.phase);
      const offset = ((y + currentTime * speed + phase) % 860) - 80;
      const sway = Math.sin(currentTime * 2.2 + phase) * 5;
      drop.setAttribute("transform", "translate(" + (x + sway).toFixed(2) + " " + offset.toFixed(2) + ")");
    });

    const ripplePulse = (currentTime * 1.15) % 1;
    const rippleOne = $("ripple-one");
    const rippleTwo = $("ripple-two");
    if (rippleOne) { rippleOne.setAttribute("rx", String(18 + ripplePulse * 26)); rippleOne.setAttribute("opacity", String(0.42 * (1 - ripplePulse))); }
    const rippleTwoPulse = (ripplePulse + 0.45) % 1;
    if (rippleTwo) { rippleTwo.setAttribute("rx", String(12 + rippleTwoPulse * 24)); rippleTwo.setAttribute("opacity", String(0.36 * (1 - rippleTwoPulse))); }

    const line = captions.find((item) => currentTime >= item.start && currentTime < item.end);
    if (caption) caption.textContent = line ? line.text : captions[captions.length - 1].text;
    if (timeline) timeline.value = String(currentTime);
    if (currentTimeLabel) currentTimeLabel.textContent = formatTime(currentTime);
    if (totalTimeLabel) totalTimeLabel.textContent = formatTime(DURATION);
  }

  function setButtonState(isPlaying) {
    const icon = playButton.querySelector(".button-icon");
    const label = playButton.querySelector(".button-label");
    if (icon) icon.textContent = isPlaying ? "Ⅱ" : "▶";
    if (label) label.textContent = isPlaying ? "暂停动画" : (currentTime >= DURATION ? "重新播放" : "播放动画");
    playButton.setAttribute("aria-label", isPlaying ? "暂停动画" : "播放动画");
  }

  function stop() {
    playing = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    setButtonState(false);
  }

  function tick(timestamp) {
    if (!playing) return;
    currentTime = startOffset + (timestamp - startedAt) / 1000;
    if (currentTime >= DURATION) {
      renderAt(DURATION);
      stop();
      return;
    }
    renderAt(currentTime);
    rafId = requestAnimationFrame(tick);
  }

  function play() {
    if (playing) return;
    if (currentTime >= DURATION) currentTime = 0;
    playing = true;
    startedAt = performance.now();
    startOffset = currentTime;
    setButtonState(true);
    rafId = requestAnimationFrame(tick);
  }

  function pause() {
    if (playing) {
      renderAt(startOffset + (performance.now() - startedAt) / 1000);
    }
    stop();
  }

  function restart() {
    stop();
    renderAt(0);
    play();
  }

  playButton.addEventListener("click", () => {
    if (playing) pause();
    else play();
  });
  restartButton.addEventListener("click", restart);
  timeline.addEventListener("input", () => {
    stop();
    renderAt(Number(timeline.value));
  });
  window.addEventListener("keydown", (event) => {
    const tag = event.target && event.target.tagName;
    if (event.code === "Space" && tag !== "INPUT" && tag !== "BUTTON") {
      event.preventDefault();
      if (playing) pause();
      else play();
    }
  });

  window.renderAt = renderAt;
  window.animationDuration = DURATION;
  window.animationFps = FPS;

  if (new URLSearchParams(window.location.search).has("export")) {
    document.body.classList.add("export-mode");
  }

  renderAt(0);
  setButtonState(false);
  window.addEventListener("pagehide", stop);
})();