import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const storyDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(storyDir, "index.html");
const outputDir = path.join(storyDir, "renders", "qa");
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const pageErrors = [];

try {
  const playerPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  playerPage.on("pageerror", (error) => pageErrors.push(error.message));
  await playerPage.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
  await playerPage.waitForFunction(() => typeof window.renderAt === "function");

  const stageRatio = await playerPage.locator("#stage").evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return rect.width / rect.height;
  });
  if (Math.abs(stageRatio - 16 / 9) > .01) throw new Error("Player stage is not 16:9");

  const exportPage = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  exportPage.on("pageerror", (error) => pageErrors.push(error.message));
  await exportPage.goto(pathToFileURL(htmlPath).href + "?export=1", { waitUntil: "load" });
  await exportPage.waitForFunction(() => typeof window.renderAt === "function");

  const exportSize = await exportPage.locator("#stage").evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height) };
  });
  if (exportSize.width !== 1280 || exportSize.height !== 720) throw new Error("Export stage must be 1280x720");

  const duplicateIds = await exportPage.locator("[id]").evaluateAll((nodes) => {
    const ids = nodes.map((node) => node.id);
    return ids.filter((id, index) => ids.indexOf(id) !== index);
  });
  if (duplicateIds.length) throw new Error("Duplicate SVG/HTML IDs: " + duplicateIds.join(", "));
  const umbrellaCount = await exportPage.locator("#spare-umbrella").count();
  if (umbrellaCount !== 1) throw new Error("Expected exactly one borrowed umbrella SVG instance");

  const checkpoints = [
    { time: 0, label: "01-opening" },
    { time: 5.5, label: "02-bird-under-shelter" },
    { time: 7.8, label: "03-reaching-to-back" },
    { time: 8.8, label: "04-pulling-umbrella-forward" },
    { time: 10.8, label: "05-bear-extends-umbrella" },
    { time: 11.8, label: "06-both-hold-handle" },
    { time: 13.3, label: "07-bird-takes-ownership" },
    { time: 14.8, label: "08-bird-under-open-umbrella" },
    { time: 17.1, label: "09-rainy-goodbye" },
    { time: 18.7, label: "10-night-to-morning" },
    { time: 21.5, label: "11-bird-arrives-with-gift" },
    { time: 24.5, label: "12-gift-at-doorstep" },
    { time: 26.8, label: "13-bird-steps-back" },
    { time: 27.2, label: "14-bear-reads-note" },
    { time: 29.8, label: "15-emotional-ending" }
  ];

  for (const item of checkpoints) {
    await exportPage.evaluate((time) => window.renderAt(time), item.time);
    const state = await exportPage.evaluate((time) => window.getAnimationState(time), item.time);
    const caption = await exportPage.locator("#caption").innerText();
    if (!caption.trim()) throw new Error("Caption missing at " + item.time + "s");
    if (item.time < 17.5 && !state.birdInsideShelter) throw new Error("Bird outside bus shelter at " + item.time + "s");
    if (item.time >= 14.8 && !state.umbrellaVisible) throw new Error("Borrowed umbrella disappeared at " + item.time + "s");
    if (item.time >= 17.8 && !state.yellowUmbrellaVisible) throw new Error("Bear's yellow umbrella disappeared at " + item.time + "s");
    await exportPage.locator("#stage").screenshot({
      path: path.join(outputDir, item.label + ".png"),
      animations: "disabled"
    });
  }

  const ownerExpectations = [
    [2, "bear-back"],
    [7.8, "bear-hand"],
    [10.8, "bear-hand"],
    [11.8, "shared"],
    [12.7, "shared"],
    [13.3, "bird-hand"],
    [20, "bird-hand"]
  ];
  for (const [time, expected] of ownerExpectations) {
    const state = await exportPage.evaluate((value) => window.getAnimationState(value), time);
    if (state.umbrellaOwner !== expected) {
      throw new Error("Umbrella owner at " + time + "s: expected " + expected + ", got " + state.umbrellaOwner);
    }
    await exportPage.evaluate((value) => window.renderAt(value), time);
    const domOwner = await exportPage.locator("#spare-umbrella").getAttribute("data-owner");
    if (domOwner !== expected) throw new Error("Rendered umbrella owner mismatch at " + time + "s");
  }

  await exportPage.evaluate((time) => window.renderAt(time), 14.8);
  if (Number(await exportPage.locator("#spare-open").getAttribute("opacity")) < .95) {
    throw new Error("Borrowed umbrella is not open by 14.8 seconds");
  }
  await exportPage.evaluate((time) => window.renderAt(time), 20);
  if (Number(await exportPage.locator("#spare-umbrella").getAttribute("opacity")) < .99) {
    throw new Error("Borrowed umbrella is hidden after the overnight transition");
  }
  if (Number(await exportPage.locator("#yellow-folded").getAttribute("opacity")) < .99) {
    throw new Error("Bear's yellow umbrella did not fold and remain beside the bear");
  }
  if (Number(await exportPage.locator("#bear-reach-arm").getAttribute("opacity")) > .01) {
    throw new Error("Bear's hand is still stretched out after the umbrella handoff");
  }

  const giftState = await exportPage.evaluate(() => window.getAnimationState(25));
  if (giftState.giftOwner !== "doorstep") throw new Error("Gift did not reach the doorstep");
  if (Math.abs(giftState.giftPosition.x - 360) > 1 || Math.abs(giftState.giftPosition.y - 590) > 1) {
    throw new Error("Gift is not positioned beside the cottage door");
  }
  const endingState = await exportPage.evaluate(() => window.getAnimationState(29));
  if (!endingState.noteReadable) throw new Error("Thank-you note was not readable in the ending");
  if (endingState.bird.x - endingState.bear.x < 180) throw new Error("Bird and bear overlap in the final composition");

  await playerPage.locator("#play-button").click();
  await playerPage.waitForTimeout(120);
  if (await playerPage.locator(".button-label").innerText() !== "暂停动画") throw new Error("Play failed");
  await playerPage.locator("#play-button").click();
  if (await playerPage.locator(".button-label").innerText() !== "播放动画") throw new Error("Pause failed");
  await playerPage.locator("#restart-button").click();
  if (await playerPage.locator(".button-label").innerText() !== "暂停动画") throw new Error("Restart failed");
  await playerPage.locator("#play-button").click();
  await playerPage.locator("#timeline").evaluate((element) => {
    element.value = "27";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  if (!(await playerPage.locator("#caption").innerText()).includes("读完纸条")) {
    throw new Error("Timeline scrubbing did not reach the note-reading scene");
  }

  if (pageErrors.length) throw new Error("Browser errors: " + pageErrors.join(" | "));
  process.stdout.write("PASS: 14 screenshots; 16:9 player; 1280x720 export; unique umbrella instance; shelter blocking; staged ownership transfer; gift at doorstep; note ending; player controls; no page errors.\n");
} finally {
  await browser.close();
}
