import { chromium } from "playwright";
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const storyDir = path.resolve(scriptDir, "..");
const htmlPath = path.join(storyDir, "index.html");
const renderDir = path.join(storyDir, "renders");
const outputPath = path.join(renderDir, "little-bear-second-umbrella.mp4");
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";

await mkdir(renderDir, { recursive: true });
const framesDir = await mkdtemp(path.join(renderDir, "frames-"));
const temporaryVideo = path.join(framesDir, "preview.mp4");
try {
  const browser = await chromium.launch({ headless: true });
  let fps;
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1
    });

    await page.goto(pathToFileURL(htmlPath).href + "?export=1", { waitUntil: "load" });
    await page.waitForFunction(() => typeof window.renderAt === "function");
    await page.evaluate(() => document.fonts.ready);

    const stage = page.locator("#stage");
    const dimensions = await stage.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height) };
    });

    if (dimensions.width !== 1280 || dimensions.height !== 720) {
      throw new Error("Export stage must be 1280x720, got " + dimensions.width + "x" + dimensions.height);
    }

    const timing = await page.evaluate(() => ({
      fps: window.animationFps, duration: window.animationDuration
    }));
    fps = timing.fps;
    const frameCount = Math.round(fps * timing.duration);
    for (let frame = 0; frame < frameCount; frame += 1) {
      const time = frame / fps;
      await page.evaluate((value) => window.renderAt(value), time);
      const filename = String(frame).padStart(5, "0") + ".png";
      await page.screenshot({ path: path.join(framesDir, filename), animations: "disabled" });
      if (frame % 90 === 0) {
        process.stdout.write("Rendered " + frame + "/" + frameCount + " frames\n");
      }
    }
  } finally {
    await browser.close();
  }

  const result = spawnSync(ffmpeg, [
    "-y",
    "-framerate", String(fps),
    "-i", path.join(framesDir, "%05d.png"),
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "18",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    temporaryVideo
  ], { stdio: "inherit" });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error("FFmpeg exited with status " + result.status);
  }

  await rename(temporaryVideo, outputPath);
  process.stdout.write("Exported: " + outputPath + "\n");
} finally {
  await rm(framesDir, { recursive: true, force: true });
}
