(() => {
  "use strict";

  const { byId: $, attr, transform, opacity, element, point, clamp, mix, ease,
    between, blend, rotate, translate, turn, track, limb, walk } = window.Rig;

  const DURATION = 30;
  const FPS = 30;
  const GROUND = 590;
  const BEAR = .84;
  const BIRD = .82;
  const BLUE = .78;
  const NIGHT_STOP = 695.32;
  const DAWN_STOP = 547.08;
  const blueDock = point(694, GROUND + 29);
  const noteDock = point(650, GROUND - 8);
  const handoff = point(790, 535);
  const shots = [
    [0, "SH001", "雨夜街道", 1.28, 524, 411],
    [3.6, "SH002", "公交站", 1.66, 763, 409],
    [6.05, "SH003", "备用伞", 1.84, 725, 391],
    [9.35, "SH004", "交接", 1.96, 791, 447],
    [13.55, "SH005", "雨停前", 1.41, 770, 413],
    [16.65, "SH006", "破晓", 1.04, 640, 367],
    [18.35, "SH007", "小鸟归来", 1.18, 724, 389],
    [22.65, "SH008", "纸条", 1.31, 616, 414]
  ];

  const bearColors = ["#ba7f5a", "#80513f", "#edc199"];
  const bearShade = ["#a66e52", "#744d42", "#d8ac87"];
  const feathers = ["#88c2c6", "#416f80", "#b9e3dd"];
  const bearFar = limb("bear-far-arm", [54, 59], [23, 21], bearShade, { rx: 13, ry: 11 });
  const bearNear = limb("bear-near-arm", [54, 59], [25, 23], bearColors, { rx: 14, ry: 12 });
  const bearFarLeg = limb("bear-far-leg", [40, 44], [32, 26], bearShade, { cx: 8, cy: 1, rx: 22, ry: 11 });
  const bearNearLeg = limb("bear-near-leg", [40, 44], [34, 28], bearColors, { cx: 9, cy: 1, rx: 23, ry: 11 });
  const birdFar = limb("bird-far-wing", [29, 31], [19, 15], ["#6aa5b1", "#416f80", "#92cbd0"], { rx: 13, ry: 7 });
  const birdNear = limb("bird-near-wing", [31, 33], [21, 17], feathers, { rx: 13, ry: 8 });

  const playButton = $("play-button");
  const restartButton = $("restart-button");
  const timeline = $("timeline");
  const currentTimeLabel = $("current-time");
  const totalTimeLabel = $("total-time");
  let currentTime = 0;
  let playing = false;
  let rafId = 0;
  let startedAt = 0;
  let startOffset = 0;

  function formatTime(seconds) {
    return "00:" + String(Math.floor(clamp(seconds, 0, DURATION))).padStart(2, "0");
  }

  function camera(t) {
    const shot = shots.findLast(([start]) => t >= start);
    const [start, code, title, scale, x, y] = shot;
    const p = t - start;
    let z = scale;
    let cx = x;
    let cy = y;
    if (code === "SH001") {
      z = mix(1, scale, between(p, .25, 3.55));
      cx = mix(640, x, between(p, .25, 3.55));
    } else if (code === "SH004") {
      z += .18 * between(p, .7, 2.4);
      cy += 21 * between(p, .7, 2.4);
    } else if (code === "SH006") {
      z = mix(scale, 1.12, between(p, 0, 1.7));
    } else if (code === "SH008") {
      const close = between(t, 23.3, 25.8) * (1 - between(t, 28.55, 29.65));
      z += .55 * close;
      z -= .23 * between(t, 28.55, 29.65);
      cy += 45 * close;
      cx += 27 * close;
    }
    const offsetX = clamp(640 - cx * z, 1280 - 1280 * z, 0);
    const offsetY = clamp(360 - cy * z, 720 - 720 * z, 0);
    transform("camera", translate(point(offsetX, offsetY)) + "scale(" + z + ")");
    $("shot-status").textContent = code + " · " + title;
  }

  function bearPose(t, morning) {
    const entry = NIGHT_STOP - 319;
    const exit = 188.16;
    const distance = morning
      ? 94.08 * between(t, 22.56, 23.68)
      : t < 14.85 ? entry * between(t, 0, 3.85) : exit * between(t, 14.85, 17);
    const direction = !morning && t >= 14.85 ? -1 : 1;
    const x = morning ? DAWN_STOP - 94.08 + distance : direction > 0 ? 319 + distance : NIGHT_STOP - distance;
    const gait = walk(distance / BEAR, 56, direction);
    const crouch = between(t, 24.03, 25.27) * (1 - between(t, 25.43, 26.6));
    const lean = morning ? crouch * 36 + 3 * between(t, 23.6, 24.05) : track(t, [[0, 1], [4, 0], [6.8, -7], [8.1, -4], [10.9, 5], [13.1, 0], [14.8, -4]]);
    const bob = -gait.bob + Math.sin(t * 4) * (1 - crouch) * 1.1;
    const sink = bob + crouch * 37;
    const upper = (p) => {
      const rotated = rotate(p, lean, 0, -62);
      return point(rotated.x, rotated.y + sink);
    };
    const toWorld = (p) => point(x + p.x * BEAR, GROUND + p.y * BEAR);
    const toLocal = (p) => point((p.x - x) / BEAR, (p.y - GROUND) / BEAR);
    const yaw = morning ? track(t, [[22.6, 0], [24.15, 13], [25.2, 6], [26.55, 15], [27.85, 10], [28.57, 1]]) :
      track(t, [[0, -2], [3.4, -3], [4.45, 10], [5.5, 5], [6.55, 16], [7.6, -13], [8.4, -9], [9.35, 8], [12.95, 4], [14.35, -7]]);
    const gaze = morning ? track(t, [[23.5, 0], [24.04, 8], [25.35, 6], [26.65, 7], [27.55, 5], [28.23, 5]]) :
      track(t, [[3.3, 0], [4.22, 4], [5.8, 3], [7.45, 4], [9.0, 1], [11.8, 5], [13.0, 2]]);
    const smile = morning ? between(t, 27.52, 28.47) : between(t, 12.9, 14);
    const worry = between(t, 3.52, 4.35) * (1 - between(t, 8.5, 10.5));
    const lookShift = morning ? 3 + gaze * .31 + 8 * between(t, 28.04, 28.54) : track(t, [[3.1, 0], [4.15, 4], [6.7, 3], [7.4, -7], [8.2, -5], [9.45, 5]]);
    const blink = [1.8, 4.31, 6.63, 9.05, 14.12, 23.0, 26.77, 28.91].some((at) => Math.abs(t - at) < .065);
    transform("bear-root", translate(point(x, GROUND)) + "scale(" + BEAR + ")");
    transform("bear-shadow", translate(point(x, GROUND)) + "scale(.86)");
    transform("bear-upper", translate(point(0, sink)) + turn(lean, 0, -62));
    transform("bear-head", translate(point(0, -232)) + turn(yaw, 0, 48));
    transform("bear-eyes-open", translate(point(lookShift, gaze)));
    transform("bear-eyes-closed", translate(point(lookShift, gaze)));
    opacity("bear-eyes-open", blink ? 0 : 1);
    opacity("bear-eyes-closed", blink ? 1 : 0);
    transform("bear-brows", translate(point(lookShift * .65, -worry * 5 - smile * 2)));
    attr("bear-brow-left", "d", "M-31 -28Q-20 " + (-31 - worry * 6) + " -10 " + (-27 - worry * 5));
    attr("bear-brow-right", "d", "M19 " + (-27 - worry * 4) + "Q29 " + (-32 - worry * 8) + " 40 -27");
    const surprise = morning ? between(t, 27.02, 27.3) * (1 - between(t, 27.45, 27.82)) : 0;
    opacity("bear-surprise", surprise);
    opacity("bear-mouth", 1 - surprise);
    attr("bear-mouth", "d", "M12 " + (39 - smile * 5) + "Q28 " + (42 + smile * 19) + " 44 " + (38 - smile * 5));

    const step = (leg, hip, foot) => {
      leg.reach(point(hip, -63 + sink * .72), point(hip * .54 + foot.x, -13 + foot.y), -1,
        clamp(-foot.y * .6, 0, 11));
    };
    step(bearFarLeg, -24, gait.far);
    step(bearNearLeg, 26, gait.near);
    return { upper, toWorld, toLocal };
  }

  function birdPose(t, morning) {
    const takeoff = between(t, 14.6, 16.84);
    const flightTime = clamp((t - 18.35) / 3.38);
    const braking = clamp((flightTime - .82) / .18);
    const flight = flightTime + .18 * (braking ** 2 - braking ** 3);
    const q = 1 - flight;
    const path = (a, b, c, d) => q ** 3 * a + 3 * q ** 2 * flight * b + 3 * q * flight ** 2 * c + flight ** 3 * d;
    const retreat = between(t, 22.2, 22.82);
    const flap = morning ? (1 - between(t, 21.12, 21.75)) : between(t, 14.48, 15.17);
    const bounce = morning ? (Math.sin(Math.PI * retreat) ** 2) * 14 : 0;
    const x = morning ? path(1440, 1080, 772, 754) + 69 * retreat : 846 + 561 * takeoff;
    const y = morning ? path(394, 286, 440, GROUND) - bounce - Math.sin(t * 22) * flap * 3 :
      GROUND - 113 * takeoff - Math.sin(t * 17) * flap * 4;
    const cold = (1 - between(t, 10.5, 12)) * Math.sin(t * 22);
    const pitch = morning ? mix(-11, 16, between(flight, .25, .91)) * (1 - between(flight, .91, 1)) :
      -12 * takeoff;
    const headDown = morning
      ? 30 * between(t, 21.52, 22.02) * (1 - between(t, 22.12, 22.55)) - 9 * between(t, 27.9, 28.44)
      : 5 + 5 * cold - 30 * between(t, 10.36, 11.42) + 16 * between(t, 12.12, 13.15);
    const bodyTilt = morning ? pitch : pitch + cold * 2.6;
    const torso = (p) => rotate(p, bodyTilt, 0, -4);
    const world = (p) => point(x - p.x * BIRD, y + p.y * BIRD);
    const local = (p) => point((x - p.x) / BIRD, (p.y - y) / BIRD);
    const beak = world(torso(rotate(point(67, -72), headDown, 13, -80)));
    const blink = [4.8, 12.53, 13.83, 22.2, 28.72].some((at) => Math.abs(t - at) < .085);
    transform("bird-root", translate(point(x, y)) + "scale(" + (-BIRD) + " " + BIRD + ")");
    transform("bird-upper", turn(bodyTilt, 0, -4));
    transform("bird-head", turn(headDown, 13, -80));
    transform("bird-tail", turn(-pitch * .57 + flap * Math.sin(t * 21) * 10, -33, -42));
    transform("bird-foot-left", turn(40 * flap, -13, -22));
    transform("bird-foot-right", turn(34 * flap, 14, -21));
    transform("bird-shadow", translate(point(x, GROUND)) + "scale(" + (1 + (GROUND - y) / 650) + " 1)");
    opacity("bird-shadow", clamp(1 - (GROUND - y) / 235, .12));
    opacity("bird-eye-open", blink ? 0 : 1);
    opacity("bird-eye-closed", blink ? 1 : 0);
    opacity("bird-blush", morning ? .27 + .48 * between(t, 27.8, 28.6) : .16 + .44 * between(t, 12.58, 13.6));
    return { torso, local, world, beak, flap };
  }

  function animateCast(t, morning) {
    const bear = bearPose(t, morning);
    const bird = birdPose(t, morning);
    const shoulder = bear.upper(point(70, -151));
    const farShoulder = bear.upper(point(8, -146));
    const sling = bear.toWorld(bear.upper(point(101, -147)));
    const ready = bear.toWorld(bear.upper(point(108, -113)));
    const nearRest = bear.upper(point(98, -63));
    const farRest = bear.upper(point(-64, -92));
    const offer = between(t, 9.61, 11.12);
    const pull = between(t, 7.67, 9.13);
    const release = between(t, 12.05, 12.52);
    const birdRaise = between(t, 12.05, 13.2);
    const joint = bird.torso(point(17, -59));
    const wingRest = bird.torso(point(-30, -42));
    const birdGrip = blend(bird.local(handoff), bird.torso(point(55, -45)), birdRaise);
    const tighten = between(t, 10.49, 11.42);
    const held = t >= 11.42 && t < 12.05;
    const blueOpen = between(t, 12.53, 13.42) * (1 - between(t, 16.2, 16.65));

    let nearTarget = nearRest;
    let farTarget = farRest;
    let blueAnchor = sling;
    let blueAngle = -8;
    let blueOwner = "bear-back";
    if (!morning) {
      const lift = blend(sling, ready, pull);
      blueAnchor = blend(lift, handoff, offer);
      blueAngle = track(t, [[7.67, -8], [8.22, 47], [9.1, 56], [10.96, 1], [12.05, 1], [13.5, -11], [16.3, 13]]);
      nearTarget = blend(nearRest, bear.toLocal(blueAnchor), between(t, 6.74, 7.67));
      nearTarget = blend(nearTarget, nearRest, release);
      if (t >= 7.67) blueOwner = "bear-hand";
      if (held) blueOwner = "shared";
      if (t >= 12.05) {
        blueAnchor = bird.world(birdGrip);
        blueOwner = "bird-hand";
      }
    }

    const yellowFold = between(t, 13.89, 14.72);
    const yellowShoulder = bear.upper(point(-45, -150));
    const yellowCarry = bear.upper(blend(point(-63, -133), point(-68, -85), yellowFold));
    const yellowStow = between(t, 8.68, 9.48) * (1 - between(t, 10.76, 12.11));
    const yellowParked = morning ? point(380, 585) : bear.toWorld(yellowCarry);
    const yellowClip = bear.toLocal(yellowParked);
    const yellowAngle = morning ? -17 : -13 - 34 * yellowFold;

    if (!morning) {
      farTarget = blend(yellowCarry, bear.toLocal(point(blueAnchor.x - 8, blueAnchor.y + 8)), yellowStow);
    }
    const notePickup = between(t, 24.39, 25.35);
    const noteLift = between(t, 25.43, 26.62);
    const noteLower = .36 * between(t, 28.03, 28.52);
    if (morning) {
      const eyeLine = bear.upper(point(104, -158));
      nearTarget = blend(nearRest, bear.toLocal(noteDock), notePickup);
      nearTarget = blend(nearTarget, eyeLine, noteLift);
      nearTarget = blend(nearTarget, bear.upper(point(96, -102)), noteLower);
    }
    const nearPaw = bear.toWorld(bearNear.reach(shoulder, nearTarget, 1, morning ? -13 * noteLift : -7));
    const farPaw = bear.toWorld(bearFar.reach(blend(yellowShoulder, farShoulder, yellowStow), farTarget, 1, 12));

    if (!morning && (blueOwner === "bear-hand" || blueOwner === "shared")) blueAnchor = nearPaw;
    const yellowAnchor = morning ? yellowParked : yellowStow > 0 ? yellowParked : farPaw;
    transform("yellow-rest-anchor", translate(yellowClip));
    transform("yellow-umbrella", translate(yellowAnchor) + turn(yellowAngle) + "scale(.77)");
    attr("yellow-umbrella", "data-owner", morning ? "doorstep" : yellowStow > 0 ? "bear-sling" : "bear-hand");
    drawCanopy("yellow", morning ? 0 : 1 - yellowFold, -275, yellowAnchor, yellowAngle, .77);

    const wingFlap = Math.sin(t * 22);
    birdFar.pose(bird.torso(point(-12, -64)), mix(115, 192 - 64 * wingFlap, bird.flap),
      mix(105, -5, bird.flap));
    if (morning && bird.flap > .001) {
      birdNear.pose(joint, 153 + bird.flap * (20 + 81 * wingFlap), 35 - bird.flap * 28);
    } else {
      const target = morning ? wingRest : blend(wingRest, birdGrip, tighten);
      const tip = birdNear.reach(joint, target, -1, -10);
      if (!morning && blueOwner === "bird-hand") blueAnchor = bird.world(tip);
    }

    let note = noteDock;
    let noteAngle = -8;
    let noteFlat = .29;
    const noteDrop = between(t, 21.86, 22.23);
    if (morning) {
      const carry = point(bird.beak.x - 3, bird.beak.y + 26);
      blueAnchor = blend(point(bird.beak.x, bird.beak.y + 2), blueDock, noteDrop);
      blueAngle = mix(76 + Math.sin(t * 7) * 4, 90, noteDrop);
      blueOwner = noteDrop === 0 ? "bird-beak" : noteDrop < 1 ? "released" : "doorstep";
      note = blend(carry, noteDock, noteDrop);
      noteAngle = mix(-15 + Math.sin(t * 9) * 8, -8, noteDrop);
      noteFlat = mix(1, .29, noteDrop);
      if (t >= 25.35) {
        note = nearPaw;
        noteFlat = mix(.29, 1, noteLift);
        noteAngle = mix(-8, -17, noteLift);
      }
      attr("note-tie", "d", "M" + bird.beak.x + " " + bird.beak.y + "L" + note.x + " " + (note.y - 15));
    } else {
      attr("note-tie", "d", "");
    }
    opacity("blue-ground-shadow", morning ? .23 * noteDrop : 0);
    opacity("note-tie", morning ? 1 - noteDrop : 0);
    attr("thank-note", "display", morning ? "inline" : "none");
    attr("thank-note", "data-owner", t >= 25.35 ? "bear-hand" : noteDrop === 0 ? "bird-beak" : noteDrop < 1 ? "released" : "doorstep");
    transform("thank-note", translate(note) + turn(noteAngle) + "scale(.78 " + (.78 * noteFlat) + ")");
    transform("spare-umbrella", translate(blueAnchor) + turn(blueAngle) + "scale(" + BLUE + ")");
    attr("spare-umbrella", "data-owner", blueOwner);
    drawCanopy("spare", morning ? 0 : blueOpen, -226, blueAnchor, blueAngle, BLUE);
  }

  function drawCanopy(id, spread, crown, anchor, angle, scale) {
    const visible = ease(spread * 5);
    opacity(id + "-open", visible);
    opacity(id + "-folded", 1 - visible);
    const roof = id === "yellow" ? 101 : 83;
    const dome = rotate(point(0, (crown + (id === "yellow" ? 120 : 101)) * scale), angle);
    const edge = point(anchor.x + dome.x, anchor.y + dome.y);
    const rainMask = id === "yellow" ? "dry-yellow" : "dry-blue";
    attr(rainMask, "d", spread < .4 ? "" : "M" + (edge.x - roof * spread) + " " + edge.y + "h" + roof * spread * 2 + "l-32 185h" + (-roof * spread * 2) + "Z");
    transform(id + "-open", translate(point(0, crown)) +
      "scale(" + mix(.08, 1, spread) + " " + mix(.55, 1, spread) + ")" + translate(point(0, -crown)));
  }

  function makeRain(id, count, speed, length, width) {
    return Array.from({ length: count }, (_, i) => {
      const l = length * (.62 + ((i * 17) % 29) / 42);
      return {
        x: (i * 991 % 1313) - 9,
        phase: i * 167 % 827,
        speed: speed + i * 31 % 170,
        node: element("path", { d: "M0 0l" + (-l * .26) + " " + l,
          "stroke-width": width, opacity: .26 + (i % 7) * .08 }, $(id))
      };
    });
  }
  const rain = [...makeRain("rain-back", 69, 290, 18, 1.15),
    ...makeRain("rain-front", 35, 505, 37, 1.9)];
  const drips = Array.from({ length: 17 }, (_, i) => ({
    x: i % 2 ? 692 + (i * 19 % 10) : 1024 + (i * 23 % 11),
    lean: i % 2 ? -.22 : .015,
    phase: (i * 13 % 43) / 43,
    node: element("path", { "stroke-width": 1.4 }, $("eave-drips"))
  }));

  function atmosphere(t) {
    const dawn = between(t, 16.75, 18.33);
    const wet = (1 - .66 * between(t, 14.15, 16.44)) * (1 - dawn);
    opacity("morning-bg", dawn);
    opacity("night-foreground", 1 - dawn);
    opacity("morning-foreground", dawn);
    for (const id of ["rain-back", "rain-front", "eave-drips", "rain-ripples"]) opacity(id, wet * .66);
    opacity("cast", t < 17.51 ? 1 - between(t, 16.53, 16.95) : between(t, 18.32, 18.79));
    for (const drop of rain) {
      const y = (drop.phase + t * drop.speed) % 827 - 55;
      drop.node.setAttribute("transform", translate(point(drop.x - y * .105, y)));
    }
    for (const { x, lean, phase, node } of drips) {
      const p = (t * 1.7 + phase) % 1;
      const y = 380 + 210 * p ** 2;
      node.setAttribute("d", "M" + (x + (y - 380) * lean) + " " + y + "l" + (lean * 10) + " " + (2 + p * 10));
      node.setAttribute("opacity", 1 - p * .75);
    }
    for (const [id, phase] of [["ripple-one", 0], ["ripple-two", .45]]) {
      const p = (t * 1.15 + phase) % 1;
      attr(id, "rx", 12 + p * 36);
      attr(id, "opacity", .6 * (1 - p));
    }
  }

  function renderAt(time) {
    currentTime = clamp(time, 0, DURATION);
    camera(currentTime);
    animateCast(currentTime, currentTime >= 17.51);
    atmosphere(currentTime);
    timeline.value = String(currentTime);
    currentTimeLabel.textContent = formatTime(currentTime);
    totalTimeLabel.textContent = formatTime(DURATION);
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

  window.animationDuration = DURATION;
  window.animationFps = FPS;
  if (new URLSearchParams(window.location.search).has("export")) {
    document.body.classList.add("export-mode");
  }
  renderAt(0);
  setButtonState(false);
  window.addEventListener("pagehide", stop);
})();
