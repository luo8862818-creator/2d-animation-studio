import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const storyDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = pathToFileURL(path.join(storyDir, "index.html")).href;
const renderDir = path.join(storyDir, "renders");
const outputDir = path.join(renderDir, "qa");
await mkdir(outputDir, { recursive: true });

const checkpoints = [
  [0, "01-night-wide"], [2.5, "02-walk"], [4.9, "03-bird-under-shelter"],
  [7.67, "04-grip-at-sling"], [8.85, "05-pull-out"], [10, "06-two-paw-offer"],
  [10.8, "07-bear-extends"], [11.8, "08-shared-grip"], [12.9, "09-bird-opens-umbrella"],
  [13.9, "10-relief"], [15.8, "11-parting"], [17.4, "12-dawn-dissolve"],
  [19.5, "13-return-flight"], [21.72, "14-flare-and-land"], [22.35, "15-gift-on-ground"],
  [23.85, "16-bear-notices-note"], [25.35, "17-pick-up"], [27, "18-read"],
  [27.32, "19-surprise"], [28.55, "20-smile"], [29.9, "21-final-wide"]
];

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const player = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const exported = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  for (const [page, source] of [[player, url], [exported, url + "?export=1"]]) {
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(source, { waitUntil: "load" });
    await page.waitForFunction(() => typeof window.renderAt === "function");
    await page.evaluate(() => document.fonts.ready);
  }
  const size = (page) => page.locator("#stage").evaluate((stage) => {
    const { width, height } = stage.getBoundingClientRect();
    return [Math.round(width), Math.round(height)];
  });
  const [width, height] = await size(player);
  assert.ok(Math.abs(width / height - 16 / 9) < .01, "player is 16:9");
  assert.deepEqual(await size(exported), [1280, 720]);

  const geometry = await exported.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    const issues = new Map();
    const check = (condition, rule, t, measurement = "") => {
      if (condition) return;
      const failure = issues.get(rule);
      if (failure) {
        failure.count++;
        failure.last = +t.toFixed(3);
      } else {
        issues.set(rule, { first: +t.toFixed(3), count: 1, measurement });
      }
    };
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const local = (x, y) => new DOMPoint(x, y);
    const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
    check(new Set(ids).size === ids.length, "unique IDs and prop instances", 0);
    const shapes = ["bear-torso-shape", "bear-head", "bird-torso-shape", "bird-head"];
    const limbs = [
      ["bear-near-arm", .84, 54, 59], ["bear-far-arm", .84, 54, 59],
      ["bear-near-leg", .84, 34, 37], ["bear-far-leg", .84, 34, 37],
      ["bird-near-wing", .82, 31, 33], ["bird-far-wing", .82, 29, 31]
    ];
    let previous = null;
    const frames = window.animationDuration * window.animationFps;
    for (let frame = 0; frame <= frames; frame++) {
      const t = frame / window.animationFps;
      window.renderAt(t);
      const camera = $("camera").getCTM().inverse();
      const matrices = new Map();
      const matrix = (id) => {
        if (!matrices.has(id)) matrices.set(id, camera.multiply($(id).getCTM()));
        return matrices.get(id);
      };
      const at = (id, x = 0, y = 0) => local(x, y).matrixTransform(matrix(id));
      const contains = (id, p) => $(id).isPointInFill(p.matrixTransform(matrix(id).inverse()));
      const bounds = (id) => {
        const { x, y, width, height } = $(id).getBBox();
        const points = [at(id, x, y), at(id, x + width, y), at(id, x, y + height), at(id, x + width, y + height)];
        return {
          l: Math.min(...points.map((p) => p.x)), r: Math.max(...points.map((p) => p.x)),
          top: Math.min(...points.map((p) => p.y)), bottom: Math.max(...points.map((p) => p.y))
        };
      };
      const alpha = Number($("cast").getAttribute("opacity"));
      const dawn = Number($("dawn-composite").getAttribute("opacity"));
      const daylight = t >= 16.95;
      const leaving = t >= 14.85 && !daylight;
      check(($("cast").parentNode === $("dawn-composite")) === daylight, "dawn scenery and cast share the dissolve", t);
      if (t >= 17.38) check(alpha === 1, "dawn cast is opaque within the scene", t, alpha);
      const blue = at("spare-umbrella");
      const yellow = at("yellow-umbrella");
      const note = daylight ? at("thank-note") : null;
      const near = at("bear-near-arm-tip");
      const far = at("bear-far-arm-tip");
      const wing = at("bird-near-wing-tip");
      const bear = at("bear-root");
      const bird = at("bird-root");
      const ground = at("bear-shadow").y;
      check(Number($("night-bg").getAttribute("opacity") ?? 1) === 1, "opaque base during dissolve", t);
      if (previous) check(dawn >= previous.dawn && dawn - previous.dawn < .04, "continuous dawn mix", t, dawn - previous.dawn);
      if (alpha > .02) {
        const [torso, head, body, birdHead] = shapes.map(bounds);
        for (const a of [torso, head]) {
          for (const b of [body, birdHead]) {
            const penetrationX = Math.min(a.r, b.r) - Math.max(a.l, b.l);
            const penetrationY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            check(penetrationX < -5 || penetrationY < -5, "body and head clearance", t, [penetrationX, penetrationY]);
          }
        }
        if (t > 4 && t < 14.5 || t > 23.7) {
          const forearm = at("bear-near-arm-lower", 59 * .72);
          check(!contains("bear-torso-shape", forearm), "bear distal forearm outside torso", t, [forearm.x, forearm.y]);
        }
        if (t >= 11.3 && t < 16.55) {
          const wingtip = at("bird-near-wing-lower", 33 * .91);
          check(!contains("bird-torso-shape", wingtip), "extended wing clears bird torso", t, [wingtip.x, wingtip.y]);
        }
        for (const [id, factor, upper, lower] of limbs) {
          const start = at(id + "-upper");
          const joint = at(id + "-lower");
          const tip = at(id + "-tip");
          check(Math.abs(dist(start, joint) - factor * upper) < .04 &&
            Math.abs(dist(joint, tip) - factor * lower) < .04, id + " maintains both bone lengths", t);
        }
        const [footA, footB] = ["bear-near-leg-tip", "bear-far-leg-tip"].map((id) => bounds(id).bottom);
        check(Math.max(footA, footB) >= ground - 3 && Math.max(footA, footB) <= ground + 3,
          "bear has a grounded support foot", t, [footA, footB, ground]);
        const birdFeet = bounds("bird-feet").bottom;
        if (t < 14.6 || (t > 21.8 && t <= 22.2) || t >= 22.83) {
          check(Math.abs(birdFeet - ground) < 4, "bird feet on ground", t, birdFeet - ground);
        } else {
          check(birdFeet <= ground + 4, "bird never sinks through ground", t, birdFeet - ground);
        }
        check(Math.abs(matrix("bear-root").a - (leaving ? -.84 : .84)) < .001 &&
          Math.abs(matrix("bird-root").a - (leaving ? .82 : -.82)) < .001,
        "constant world scale and travel direction", t);
        check($("cast").compareDocumentPosition($("rain-front")) & Node.DOCUMENT_POSITION_FOLLOWING,
          "foreground rain above cast", t);
        if (previous?.alpha > .02 && previous.leaving === leaving) {
          check(dist(blue, previous.blue) < 20, "blue grip has continuous trajectory", t, dist(blue, previous.blue));
          check(dist(yellow, previous.yellow) < 13, "yellow grip has continuous trajectory", t, dist(yellow, previous.yellow));
          if (note && previous.note) {
            check(dist(note, previous.note) < 22, "note has continuous trajectory", t, dist(note, previous.note));
          }
        }
      }

      if (t < 14.55) {
        check($("dry-zone").isPointInFill(at("bird-torso-shape", 0, -49)), "bird is sheltered while waiting", t);
      }
      if (t >= 7.67 && t < 12.05) check(dist(blue, near) < .8, "bear grips spare handle", t, dist(blue, near));
      if (t >= 9.48 && t <= 10.55) check(dist(blue, far) < 14, "other paw supports spare", t, dist(blue, far));
      if (t >= 11.42 && t < 16.55) check(dist(blue, wing) < .8, "wing holds spare handle", t, dist(blue, wing));
      if (t >= 11.45 && t < 12.04) {
        check($("spare-umbrella").dataset.owner === "shared" && dist(near, wing) < .8,
          "shared grip before release", t, dist(near, wing));
      }
      if (t >= 12.72 && t <= 16.45) check(dist(blue, near) > 20, "bear releases spare before departure", t, dist(blue, near));
      if (t >= 13.45 && t <= 16.15) {
        check(bounds("spare-open").r - bounds("spare-open").l > 150 &&
          Number($("spare-open").getAttribute("opacity")) > .99, "blue canopy is fully open", t);
      }
      if (t < 16.55 && $("yellow-umbrella").dataset.owner === "bear-hand") {
        check(dist(yellow, far) < .8, "yellow handle in bear paw", t, dist(yellow, far));
      }
      if (t >= 18.4 && t <= 21.85) {
        check(dist(blue, at("bird-beak", 67, -72)) < 3, "beak grips returned umbrella", t);
      }
      if (t >= 22.24) {
        check(dist(blue, at("bird-root")) > 35 && Math.abs(blue.y - ground - 29) < 1,
          "returned umbrella stays in foreground beside landing", t);
      }
      if (t > 25.28 && t < 25.4) check(dist(note, near) < 3, "paw meets paper on floor", t);
      if (t >= 25.37) check(dist(note, near) < .8, "paper stays in paw", t);
      if (t >= 26.62 && t <= 27.75) {
        const eyes = at("bear-eyes-open", 29, -13);
        const paper = at("thank-note", 34, 0);
        check(paper.x - eyes.x >= 26 && paper.x - eyes.x <= 100 &&
          paper.y - eyes.y >= 21 && paper.y - eyes.y <= 87, "paper in bear reading region", t,
          [paper.x - eyes.x, paper.y - eyes.y]);
      }
      if (t >= 29.66) {
        const a = $("bear-head").getBoundingClientRect();
        const b = $("bird-root").getBoundingClientRect();
        check(a.left > 70 && b.right < 1210 && b.left > a.right + 45, "final two-shot has separation and margins", t);
      }
      previous = { blue, yellow, note, alpha, dawn, leaving };
    }
    return { frames: frames + 1, issues: [...issues] };
  });

  const capture = async (time, name) => {
    await exported.evaluate(async (value) => {
      window.renderAt(value);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, time);
    return exported.screenshot({ path: name && path.join(outputDir, name + ".png"), animations: "disabled" });
  };
  const shots = [];
  const posture = [];
  const svgState = () => exported.locator("#film").evaluate((film) => film.outerHTML);
  for (const [time, label] of checkpoints) {
    shots.push(await capture(time, label));
    posture.push(await svgState());
  }
  assert.deepEqual(geometry.issues, [], "rendered geometry violations");

  // Drop the image to 128x72 so rasterization noise cannot dominate the dissolve check.
  const difference = async (a, b) => exported.evaluate(async (images) => {
    const rgba = async (source) => {
      const image = new Image();
      image.src = "data:image/png;base64," + source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 72;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0, 128, 72);
      return ctx.getImageData(0, 0, 128, 72).data;
    };
    const [first, second] = await Promise.all(images.map(rgba));
    return first.reduce((sum, value, i) => sum + Math.abs(value - second[i]), 0) / first.length;
  }, [a.toString("base64"), b.toString("base64")]);
  let maxSeekDifference = 0;
  for (const [index, [time]] of checkpoints.entries()) {
    await exported.evaluate((value) => window.renderAt(value), 30 - time);
    const revisited = await capture(time);
    const replay = await svgState();
    if (replay !== posture[index]) {
      const at = [...replay].findIndex((character, i) => character !== posture[index][i]);
      assert.fail("time seek changed the SVG at " + time + "s near " + replay.slice(at - 35, at + 35));
    }
    const delta = shots[index].equals(revisited) ? 0 : await difference(shots[index], revisited);
    maxSeekDifference = Math.max(maxSeekDifference, delta);
    assert.ok(delta <= .12, "time seek pixel error at " + time + "s: " + delta);
  }
  assert.ok(await difference(await capture(17.4), await capture(17.4 + 1 / 30)) < 4, "dissolve has no one-frame flash");
  assert.ok(await difference(shots[0], shots.at(-1)) > 20, "night and dawn render distinct compositions");

  const button = player.locator("#play-button");
  const label = player.locator(".button-label");
  const timeline = player.locator("#timeline");
  await button.click();
  await player.waitForFunction(() => Number(document.querySelector("#timeline").value) > .04);
  assert.equal(await label.innerText(), "暂停动画");
  await button.click();
  assert.equal(await label.innerText(), "播放动画");
  const paused = await timeline.inputValue();
  await player.waitForTimeout(100);
  assert.equal(await timeline.inputValue(), paused);
  await player.locator("#restart-button").click();
  assert.equal(await label.innerText(), "暂停动画");
  assert.ok(Number(await timeline.inputValue()) < .25);
  await timeline.evaluate((node) => {
    node.value = "27";
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.equal(await label.innerText(), "播放动画");
  assert.match(await player.locator("#shot-status").innerText(), /SH008/);
  assert.match(await player.locator("#current-time").innerText(), /00:27/);
  await player.setViewportSize({ width: 1366, height: 768 });
  assert.ok(await button.evaluate((node) => node.getBoundingClientRect().bottom <= innerHeight),
    "play button fits in the desktop viewport");
  await player.evaluate(() => window.renderAt(29.95));
  await button.click();
  await player.waitForFunction(() => document.querySelector(".button-label").textContent === "重新播放");
  assert.equal(await button.getAttribute("aria-label"), "重新播放");
  await timeline.focus();
  await timeline.press("Home");
  assert.equal(await timeline.inputValue(), "0");
  assert.equal(await label.innerText(), "播放动画");
  assert.equal(await button.getAttribute("aria-label"), "播放动画");
  assert.deepEqual(errors, [], "no JavaScript errors");
  console.log("PASS browser: " + geometry.frames + " geometry samples; " + shots.length +
    " seek comparisons (max pixel error " + maxSeekDifference.toFixed(3) +
    "/255); 16:9 and 720p canvases; player controls; no page errors.");
} finally {
  await browser.close();
}

const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
const mp4 = path.join(renderDir, "little-bear-second-umbrella.mp4");
const probe = JSON.parse(execFileSync(ffprobe, [
  "-v", "error", "-select_streams", "v:0", "-show_entries",
  "stream=codec_name,pix_fmt,width,height,r_frame_rate,nb_frames:format=duration",
  "-of", "json", mp4
], { encoding: "utf8" }));
const [video] = probe.streams;
assert.deepEqual([video.codec_name, video.pix_fmt, video.width, video.height, video.r_frame_rate, video.nb_frames],
  ["h264", "yuv420p", 1280, 720, "30/1", "900"]);
assert.equal(Number(probe.format.duration), 30);
console.log("PASS FFprobe: 30 seconds, 900 frames, H.264 1280×720 at 30 fps.");
