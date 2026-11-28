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
  const lerp = (a, b, p) => a + (b - a) * p;
  const mix = (a, b, t) => lerp(a, b, smooth(t));

  function sample(frames, time) {
    if (time <= frames[0].t) return { ...frames[0] };
    for (let i = 0; i < frames.length - 1; i += 1) {
      const a = frames[i];
      const b = frames[i + 1];
      if (time <= b.t) {
        const p = smooth((time - a.t) / (b.t - a.t));
        const value = { t: time };
        Object.keys(a).forEach((key) => {
          if (key !== "t") value[key] = lerp(a[key], b[key], p);
        });
        return value;
      }
    }
    return { ...frames[frames.length - 1] };
  }

  function setOpacity(id, value) {
    const node = $(id);
    if (node) node.setAttribute("opacity", String(clamp(value, 0, 1)));
  }

  function setTransform(id, value) {
    const node = $(id);
    if (node) node.setAttribute("transform", value);
  }

  function setAttr(id, name, value) {
    const node = $(id);
    if (node) node.setAttribute(name, String(value));
  }

  function formatTime(seconds) {
    return "00:" + String(Math.floor(clamp(seconds, 0, DURATION))).padStart(2, "0");
  }

  const cameraFrames = [
    { t: 0, x: 0, y: 0, s: 1 },
    { t: 4.5, x: 0, y: 0, s: 1 },
    { t: 6.0, x: -55, y: -18, s: 1.08 },
    { t: 10.5, x: -55, y: -18, s: 1.08 },
    { t: 14.5, x: -35, y: -12, s: 1.05 },
    { t: 17.4, x: 0, y: 0, s: 1 },
    { t: 18.5, x: 0, y: 0, s: 1 },
    { t: 23.5, x: -65, y: -38, s: 1.1 },
    { t: 30, x: -65, y: -38, s: 1.1 }
  ];

  const bearFrames = [
    { t: 0, x: 240, y: 590, s: 0.86 },
    { t: 4.6, x: 570, y: 590, s: 0.86 },
    { t: 17.5, x: 570, y: 590, s: 0.86 },
    { t: 18.5, x: 520, y: 590, s: 0.86 },
    { t: 24.7, x: 520, y: 590, s: 0.86 },
    { t: 25.5, x: 490, y: 590, s: 0.86 },
    { t: 30, x: 490, y: 590, s: 0.86 }
  ];

  const birdFrames = [
    { t: 0, x: 870, y: 590, s: 0.86, r: 0 },
    { t: 17.5, x: 870, y: 590, s: 0.86, r: 0 },
    { t: 18.5, x: 1110, y: 465, s: 0.86, r: -7 },
    { t: 21.5, x: 760, y: 445, s: 0.86, r: 0 },
    { t: 23.5, x: 440, y: 570, s: 0.86, r: 7 },
    { t: 30, x: 440, y: 570, s: 0.86, r: 0 }
  ];

  const captions = [
    { start: 0, end: 4.4, text: "雨夜，小熊撑着黄色的伞，走过安静的街道。" },
    { start: 4.4, end: 7.2, text: "公交站里，一只小鸟被冷雨淋得发抖。" },
    { start: 7.2, end: 10.2, text: "小熊想了想，决定把备用伞送给它。" },
    { start: 10.2, end: 13.5, text: "小熊伸出伞柄，小鸟用翅膀稳稳接住。" },
    { start: 13.5, end: 17.5, text: "确认小鸟握紧后，小熊才轻轻松开手。" },
    { start: 17.5, end: 19.2, text: "一夜过去。" },
    { start: 19.2, end: 23.5, text: "第二天清晨，小鸟带着一份小礼物飞来。" },
    { start: 23.5, end: 25.2, text: "它把小伞和感谢纸条，放在小熊家门口。" },
    { start: 25.2, end: 27.6, text: "小熊弯下腰，读完纸条，露出了笑容。" },
    { start: 27.6, end: 30.1, text: "原来，善意会找到回家的路。" }
  ];

  const rain = Array.from(svg.querySelectorAll("[data-rain]"));
  let currentTime = 0;
  let playing = false;
  let rafId = 0;
  let startedAt = 0;
  let startOffset = 0;

  function bearHandPose(time, bear) {
    const rest = { x: 38, y: -132 };
    if (time < 7.4) return rest;
    if (time < 8.2) {
      const p = (time - 7.4) / .8;
      return { x: mix(38, -60, p), y: mix(-132, -135, p) };
    }
    if (time < 9.2) {
      const p = (time - 8.2) / 1.0;
      return { x: mix(-60, 67, p), y: mix(-135, -126, p) };
    }
    if (time < 11.4) {
      const p = smooth((time - 9.2) / 2.2);
      const worldX = mix(bear.x + 67 * bear.s, 790, p);
      const worldY = mix(bear.y - 126 * bear.s, 510, p);
      return { x: (worldX - bear.x) / bear.s, y: (worldY - bear.y) / bear.s };
    }
    if (time < 12.8) return { x: (790 - bear.x) / bear.s, y: (510 - bear.y) / bear.s };
    if (time < 14.0) {
      return {
        x: mix((790 - bear.x) / bear.s, 42, (time - 12.8) / 1.2),
        y: mix((510 - bear.y) / bear.s, -138, (time - 12.8) / 1.2)
      };
    }
    if (time >= 25.5 && time < 27.2) {
      const p = smooth((time - 25.5) / 1.7);
      const worldX = mix(bear.x + 42 * bear.s, 420, p);
      const worldY = mix(bear.y - 138 * bear.s, 520, p);
      return { x: (worldX - bear.x) / bear.s, y: (worldY - bear.y) / bear.s };
    }
    if (time >= 27.2 && time < 28.2) return { x: (420 - bear.x) / bear.s, y: (520 - bear.y) / bear.s };
    if (time >= 28.2 && time < 29.2) {
      return {
        x: mix((420 - bear.x) / bear.s, 42, (time - 28.2) / 1),
        y: mix((520 - bear.y) / bear.s, -138, (time - 28.2) / 1)
      };
    }
    return rest;
  }

  function umbrellaState(time, bear, bird) {
    const back = { x: bear.x - 62 * bear.s, y: bear.y - 135 * bear.s, r: -18 };
    const backGrip = { x: bear.x - 60 * bear.s, y: bear.y - 135 * bear.s, r: -18 };
    const bearGrip = { x: bear.x + 67 * bear.s, y: bear.y - 126 * bear.s, r: 0 };
    const shared = { x: 790, y: 510, r: 0 };
    const birdGrip = { x: bird.x - 20, y: bird.y - 20, r: 0 };

    if (time < 7.4) return { ...back, owner: "bear-back", open: 0 };
    if (time < 8.2) {
      const p = smooth((time - 7.4) / .8);
      return { x: mix(back.x, backGrip.x, p), y: mix(back.y, backGrip.y, p), r: -18, owner: "bear-hand", open: 0 };
    }
    if (time < 9.2) {
      const p = smooth((time - 8.2) / 1.0);
      return { x: mix(backGrip.x, bearGrip.x, p), y: mix(backGrip.y, bearGrip.y, p), r: mix(-18, 0, p), owner: "bear-hand", open: 0 };
    }
    if (time < 11.4) {
      const p = smooth((time - 9.2) / 2.2);
      return { x: mix(bearGrip.x, shared.x, p), y: mix(bearGrip.y, shared.y, p), r: 0, owner: "bear-hand", open: 0 };
    }
    if (time < 12.8) return { ...shared, owner: "shared", open: 0 };
    if (time < 14.2) {
      const p = smooth((time - 12.8) / 1.4);
      return { x: mix(shared.x, birdGrip.x, p), y: mix(shared.y, birdGrip.y, p), r: 0, owner: "bird-hand", open: smooth((time - 13.4) / .8) };
    }
    return { ...birdGrip, owner: "bird-hand", open: 1 };
  }

  function renderAt(time) {
    currentTime = clamp(time, 0, DURATION);
    const camera = sample(cameraFrames, currentTime);
    setTransform("camera", "translate(" + camera.x.toFixed(2) + " " + camera.y.toFixed(2) + ") scale(" + camera.s.toFixed(4) + ")");

    const bear = sample(bearFrames, currentTime);
    const bird = sample(birdFrames, currentTime);
    const walkIn = 1 - smooth(currentTime / 4.6);
    const walkHome = smooth((currentTime - 24.7) / .8) * (1 - smooth((currentTime - 25.5) / .2));
    const walkAmount = Math.max(walkIn, walkHome);
    const walkPhase = currentTime * 10.5;
    const legSwing = Math.sin(walkPhase) * 27 * walkAmount;
    const bodyBob = Math.abs(Math.sin(walkPhase)) * 3.5 * walkAmount;
    setTransform("bear-root", "translate(" + bear.x.toFixed(2) + " " + bear.y.toFixed(2) + ") scale(" + bear.s + ")");
    setTransform("bear-leg-back", "translate(-27 -62) rotate(" + (-legSwing).toFixed(2) + ")");
    setTransform("bear-leg-front", "translate(24 -62) rotate(" + legSwing.toFixed(2) + ")");
    setTransform("bear-body", "translate(0 " + (-bodyBob).toFixed(2) + ") rotate(" + (walkAmount * Math.sin(walkPhase) * 1.6).toFixed(2) + ")");
    setTransform("bear-arm-rest", "translate(0 " + (-bodyBob).toFixed(2) + ") rotate(" + (-legSwing * .45).toFixed(2) + " -45 -155)");
    const headTurn = sample([
      { t: 0, r: 0 }, { t: 4.6, r: 0 }, { t: 6.3, r: 11 },
      { t: 8.5, r: 7 }, { t: 13.5, r: 1 }, { t: 17.5, r: 0 },
      { t: 24.8, r: 0 }, { t: 26.1, r: 13 }, { t: 27.6, r: 10 },
      { t: 28.5, r: -5 }, { t: 30, r: -4 }
    ], currentTime).r;
    setTransform("bear-head", "translate(0 " + (-235 - bodyBob).toFixed(2) + ") rotate(" + headTurn.toFixed(2) + ")");

    const hand = bearHandPose(currentTime, bear);
    const armPath = $("bear-arm-path");
    const bearPaw = $("bear-paw");
    if (armPath) {
      const shoulderX = 38;
      const shoulderY = -150 - bodyBob;
      const controlX = shoulderX + (hand.x - shoulderX) * .5;
      const controlY = shoulderY + (hand.y - shoulderY) * .35 - 12;
      armPath.setAttribute("d", "M" + shoulderX + " " + shoulderY + " Q" + controlX.toFixed(2) + " " + controlY.toFixed(2) + " " + hand.x.toFixed(2) + " " + hand.y.toFixed(2));
    }
    if (bearPaw) {
      bearPaw.setAttribute("cx", String(hand.x));
      bearPaw.setAttribute("cy", String(hand.y));
    }
    setOpacity("bear-reach-arm", ((currentTime >= 7.4 && currentTime < 14.0) || (currentTime >= 25.5 && currentTime < 29.2)) ? 1 : 0);

    const birdFlight = currentTime >= 18.5 && currentTime < 23.5;
    const birdBob = birdFlight ? Math.sin(currentTime * 11) * 5 : Math.sin(currentTime * 4.2) * (currentTime < 13 ? 2.5 : 1);
    const birdShiver = currentTime < 12.6 ? Math.sin(currentTime * 18) * (1 - smooth((currentTime - 11.5) / 1.1)) * 3.2 : 0;
    setTransform("bird-root", "translate(" + bird.x.toFixed(2) + " " + (bird.y + birdBob).toFixed(2) + ") scale(-" + bird.s + " " + bird.s + ") rotate(" + (bird.r + birdShiver).toFixed(2) + ")");
    const wingAngle = birdFlight ? Math.sin(currentTime * 18) * 28 : (currentTime < 13 ? Math.sin(currentTime * 8) * 7 : Math.sin(currentTime * 3) * 3);
    setTransform("bird-wing", "translate(-24 -52) rotate(" + wingAngle.toFixed(2) + ")");

    const birdPose = { ...bird, y: bird.y + birdBob };
    const umbrella = umbrellaState(currentTime, bear, birdPose);
    setTransform("spare-umbrella", "translate(" + umbrella.x.toFixed(2) + " " + umbrella.y.toFixed(2) + ") rotate(" + umbrella.r.toFixed(2) + ") scale(.78)");
    setAttr("spare-umbrella", "data-owner", umbrella.owner);
    setOpacity("spare-umbrella", 1);
    setOpacity("spare-folded", 1 - umbrella.open);
    setOpacity("spare-open", umbrella.open);

    const wingStart = { x: bird.x + 20 * bird.s, y: bird.y + birdBob - 52 * bird.s };
    const wingBlend = smooth((currentTime - 10.4) / 1.0);
    const wingEnd = {
      x: mix(wingStart.x, umbrella.x, wingBlend),
      y: mix(wingStart.y, umbrella.y, wingBlend)
    };
    const birdArmPath = $("bird-arm-path");
    const birdPaw = $("bird-paw");
    if (birdArmPath) {
      const cx = (wingStart.x + wingEnd.x) / 2 - 12;
      const cy = Math.min(wingStart.y, wingEnd.y) - 16;
      birdArmPath.setAttribute("d", "M" + wingStart.x.toFixed(2) + " " + wingStart.y.toFixed(2) + " Q" + cx.toFixed(2) + " " + cy.toFixed(2) + " " + wingEnd.x.toFixed(2) + " " + wingEnd.y.toFixed(2));
    }
    if (birdPaw) {
      birdPaw.setAttribute("cx", wingEnd.x.toFixed(2));
      birdPaw.setAttribute("cy", wingEnd.y.toFixed(2));
    }
    setOpacity("bird-reach-arm", currentTime >= 10.4 ? 1 : 0);

    const yellowFold = smooth((currentTime - 17.8) / 1.2);
    const yellowUmbrellaTransform = "translate(" + mix(0, 78, yellowFold).toFixed(2) + " " + mix(-155, -18, yellowFold).toFixed(2) + ") rotate(" + mix(0, 22, yellowFold).toFixed(2) + ") scale(" + mix(1, .58, yellowFold).toFixed(3) + ")";
    setTransform("yellow-umbrella", yellowUmbrellaTransform);
    setTransform("bear-umbrella-arm", yellowUmbrellaTransform);
    setOpacity("yellow-open", 1 - yellowFold);
    setOpacity("yellow-folded", yellowFold);

    const nightAmount = 1 - smooth((currentTime - 17.8) / 1.0);
    const morningAmount = smooth((currentTime - 18.0) / 1.1);
    setOpacity("night-bg", nightAmount);
    setOpacity("morning-bg", morningAmount);
    setOpacity("rain-layer", 1 - smooth((currentTime - 17.2) / .8));
    setOpacity("time-transition", Math.max(
      smooth((currentTime - 17.6) / .45) * (1 - smooth((currentTime - 18.35) / .55)),
      0
    ));

    const giftPosition = currentTime < 23.5
      ? { x: bird.x - 48, y: bird.y - 10 }
      : {
          x: mix(bird.x - 48, 360, (currentTime - 23.5) / .9),
          y: mix(bird.y - 10, 590, (currentTime - 23.5) / .9)
        };
    setTransform("gift", "translate(" + giftPosition.x.toFixed(2) + " " + giftPosition.y.toFixed(2) + ")");
    setOpacity("gift", smooth((currentTime - 19.0) / .45));
    setOpacity("gift-string", currentTime >= 19.0 && currentTime < 24.25 ? 1 : 0);
    const stringPath = $("gift-string-path");
    if (stringPath) {
      const beakX = bird.x - 43 * bird.s;
      const beakY = bird.y - 72 * bird.s + birdBob;
      const giftX = giftPosition.x - 3;
      const giftY = giftPosition.y - 25;
      stringPath.setAttribute("d", "M" + beakX.toFixed(2) + " " + beakY.toFixed(2) + " Q" + ((beakX + giftX) / 2).toFixed(2) + " " + ((beakY + giftY) / 2 - 8).toFixed(2) + " " + giftX.toFixed(2) + " " + giftY.toFixed(2));
    }

    const noteLift = smooth((currentTime - 26.0) / .8) * (1 - smooth((currentTime - 28.3) / .5));
    setTransform("thank-note", "translate(" + (55 + 12 * noteLift).toFixed(2) + " " + (-8 - 62 * noteLift).toFixed(2) + ") rotate(" + (-5 - 2 * noteLift).toFixed(2) + ")");
    setAttr("bear-mouth", "d", currentTime >= 27.2 ? "M10 35 Q28 59 46 35" : "M12 39 Q28 49 42 38");
    setOpacity("bear-eyes-open", 1);
    setOpacity("bear-eyes-closed", 0);
    setOpacity("bird-eye-open", 1);
    setOpacity("bird-eye-closed", 0);
    const bearBlink = [2.8, 6.1, 9.4, 15.7, 22.1, 27.9].some((point) => Math.abs(currentTime - point) < .075);
    const birdBlink = [7.0, 14.8, 24.8, 29.0].some((point) => Math.abs(currentTime - point) < .08);
    if (bearBlink) {
      setOpacity("bear-eyes-open", 0);
      setOpacity("bear-eyes-closed", 1);
    }
    if (birdBlink) {
      setOpacity("bird-eye-open", 0);
      setOpacity("bird-eye-closed", 1);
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
    if (rippleOne) {
      rippleOne.setAttribute("rx", String(18 + ripplePulse * 26));
      rippleOne.setAttribute("opacity", String(.42 * (1 - ripplePulse)));
    }
    const rippleTwoPulse = (ripplePulse + .45) % 1;
    if (rippleTwo) {
      rippleTwo.setAttribute("rx", String(12 + rippleTwoPulse * 24));
      rippleTwo.setAttribute("opacity", String(.36 * (1 - rippleTwoPulse)));
    }

    const line = captions.find((item) => currentTime >= item.start && currentTime < item.end);
    if (caption) caption.textContent = line ? line.text : captions[captions.length - 1].text;
    if (timeline) timeline.value = String(currentTime);
    if (currentTimeLabel) currentTimeLabel.textContent = formatTime(currentTime);
    if (totalTimeLabel) totalTimeLabel.textContent = formatTime(DURATION);
  }

  function getAnimationState(time) {
    const t = clamp(time, 0, DURATION);
    const bear = sample(bearFrames, t);
    const bird = sample(birdFrames, t);
    const umbrella = umbrellaState(t, bear, bird);
    const giftPlaced = t >= 24.4;
    return {
      time: t,
      bear: { x: bear.x, y: bear.y },
      bird: { x: bird.x, y: bird.y },
      birdInsideShelter: t < 17.5 && bird.x >= 700 && bird.x <= 1025 && bird.y >= 560 && bird.y <= 620,
      umbrellaOwner: umbrella.owner,
      umbrellaVisible: true,
      yellowUmbrellaVisible: true,
      umbrellaOpen: umbrella.open >= .95,
      giftOwner: giftPlaced ? "doorstep" : (t >= 19 ? "bird" : "none"),
      giftPosition: giftPlaced ? { x: 360, y: 590 } : { x: bird.x - 48, y: bird.y - 10 },
      noteReadable: t >= 26.8
    };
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
    if (playing) renderAt(startOffset + (performance.now() - startedAt) / 1000);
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
  window.getAnimationState = getAnimationState;
  window.animationDuration = DURATION;
  window.animationFps = FPS;

  if (new URLSearchParams(window.location.search).has("export")) {
    document.body.classList.add("export-mode");
  }

  renderAt(0);
  setButtonState(false);
  window.addEventListener("pagehide", stop);
})();