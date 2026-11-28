import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const storyDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(storyDir, "index.html");
const outputDir = path.join(storyDir, "renders", "qa");
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1
});
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

try {
  await page.goto(pathToFileURL(htmlPath).href + "?export=1", { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.renderAt === "function");

  const stageSize = await page.locator("#stage").evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height) };
  });
  if (stageSize.width !== 1280 || stageSize.height !== 720) {
    throw new Error("Expected 1280x720 stage, got " + stageSize.width + "x" + stageSize.height);
  }

  const checkpoints = [
    { time: 0, label: "opening" },
    { time: 5.5, label: "bear-notices-bird" },
    { time: 8.5, label: "spare-umbrella-unhooked" },
    { time: 11.5, label: "umbrella-handoff" },
    { time: 14, label: "umbrella-open" },
    { time: 16, label: "bird-sheltered" },
    { time: 19, label: "morning-transition" },
    { time: 22, label: "thank-you-note" },
    { time: 26, label: "emotional-ending" },
    { time: 29.9, label: "final-frame" }
  ];

  for (const checkpoint of checkpoints) {
    await page.evaluate((time) => window.renderAt(time), checkpoint.time);
    const caption = await page.locator("#caption").innerText();
    if (!caption.trim()) throw new Error("Caption missing at " + checkpoint.time + "s");
    await page.locator("#stage").screenshot({
      path: path.join(outputDir, checkpoint.label + ".png"),
      animations: "disabled"
    });
  }

  const openCanopyOpacity = await page.locator("#open-canopy").getAttribute("opacity");
  await page.evaluate((time) => window.renderAt(time), 14);
  const canopyAtHandoff = Number(await page.locator("#open-canopy").getAttribute("opacity"));
  if (canopyAtHandoff < 0.95) throw new Error("Umbrella should be open by 14 seconds");

  await page.evaluate((time) => window.renderAt(time), 22);
  const giftOpacity = Number(await page.locator("#gift").getAttribute("opacity"));
  if (giftOpacity < 0.95) throw new Error("Gift should be visible by 22 seconds");

  await page.evaluate((time) => window.renderAt(time), 0);
  await page.locator("#play-button").click();
  await page.waitForTimeout(140);
  const playingLabel = await page.locator(".button-label").innerText();
  if (playingLabel !== "暂停动画") throw new Error("Play button did not enter playing state");

  await page.locator("#play-button").click();
  const pausedLabel = await page.locator(".button-label").innerText();
  if (pausedLabel !== "播放动画") throw new Error("Pause button did not enter paused state");

  await page.locator("#restart-button").click();
  const restartLabel = await page.locator(".button-label").innerText();
  if (restartLabel !== "暂停动画") throw new Error("Restart button did not restart playback");

  await page.locator("#play-button").click();
  await page.locator("#timeline").evaluate((element) => {
    element.value = "22";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const scrubbedCaption = await page.locator("#caption").innerText();
  if (!scrubbedCaption.includes("小小的伞")) throw new Error("Timeline scrubbing did not update the story caption");

  if (pageErrors.length) throw new Error("Browser errors: " + pageErrors.join(" | "));

  process.stdout.write("Browser verification passed: 10 timeline checkpoints, 1280x720 stage, handoff/gift states, play/pause/restart/scrub.\n");
} finally {
  await browser.close();
}
