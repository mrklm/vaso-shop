import { chromium } from "playwright";
export async function open({ gpu = process.env.GPU === "1" } = {}) {
  // GPU=1 : vraie carte graphique ; sinon rendu logiciel SwiftShader (lent mais fiable).
  const browser = await chromium.launch({
    executablePath: process.env.PW_CHROME || undefined,
    args: gpu
      ? ["--use-angle=gl", "--ignore-gpu-blocklist", "--enable-gpu"]
      : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  // Le vieux pilote Intel renvoie à tort VALIDATE_STATUS = false : on ignore ce contrôle.
  await page.addInitScript(() => {
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const original = proto.getProgramParameter;
      proto.getProgramParameter = function (program, pname) {
        if (pname === 0x8b83) return true;
        return original.call(this, program, pname);
      };
    }
  });
  await page.clock.install();
  if (process.env.HIDE_MAIN) {
    await page.addInitScript(() => {
      const add = () => {
        const style = document.createElement("style");
        style.textContent = ".viewer-3d:not(.viewer-3d-preview){display:none!important}";
        document.head.appendChild(style);
      };
      if (document.head) add();
      else document.addEventListener("DOMContentLoaded", add);
    });
  }
  await page.goto("http://localhost:5199/vaso-shop/");
  const cdp = await page.context().newCDPSession(page);
  page.snap = async (path, clip) => {
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "png",
      ...(clip ? { clip: { ...clip, scale: 1 } } : {}),
    });
    const { writeFileSync } = await import("node:fs");
    writeFileSync(path, Buffer.from(data, "base64"));
  };
  return { browser, page };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Fait avancer le temps virtuel en laissant au vrai temps la possibilité de traiter (workers, réseau). */
export async function settle(page, virtualMs, realMs = virtualMs) {
  const steps = Math.max(1, Math.round(virtualMs / 100));
  for (let i = 0; i < steps; i++) { await page.clock.runFor(100); await sleep(realMs / steps); }
}
let frameIndex = 0;
export function resetFrames(n = 0) { frameIndex = n; }
/** Capture `count` images à 30 i/s. */
export async function shoot(page, dir, count, clip, onFrame) {
  for (let i = 0; i < count; i++) {
    if (onFrame) await onFrame(i);
    await page.clock.runFor(1000 / 30);
    await page.snap(`${dir}/f${String(frameIndex++).padStart(5, "0")}.png`, clip);
  }
}
/** Clic par le DOM : les clics Playwright attendent une image, bloquée par l'horloge figée. */
export async function clickText(page, text) {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll("button")].find(
      (el) => (el.innerText || el.getAttribute("aria-label") || "").trim() === t,
    );
    if (!b) return false;
    b.scrollIntoView({ block: "center" });
    b.click();
    return true;
  }, text);
  if (!ok) throw new Error("bouton introuvable : " + text);
}
/** Agrandit un viewer 3D en plein cadre carré pour la capture. */
export async function stageViewer(page, selector, size = 1080) {
  await page.addStyleTag({
    content: `${selector}{position:fixed!important;left:0!important;top:0!important;width:${size}px!important;height:${size}px!important;z-index:2147483000!important;}
    .viewer-3d-interaction-toggle,.shop-mesh-loading{display:none!important}`,
  });
}
/** Capture le canvas WebGL (fond transparent) dans un fichier PNG. */
export async function grabCanvas(page, selector, path) {
  const url = await page.evaluate((sel) => document.querySelector(sel)?.toDataURL("image/png") ?? null, selector);
  if (!url) throw new Error("canvas introuvable " + selector);
  const { writeFileSync } = await import("node:fs");
  writeFileSync(path, Buffer.from(url.split(",")[1], "base64"));
}

/** Valide l'étape 01 (répond « non » à la question soliflore si elle est posée). */
export async function confirmModel(page) {
  await page.evaluate(() => {
    const radio = document.querySelector('input[name="solifloreChoice"][value="no"]');
    if (radio) radio.click();
  });
  await page.clock.runFor(200);
  await clickText(page, "Je valide ce modèle");
}
