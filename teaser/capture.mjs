// Capture image par image des séquences 3D du teaser (fond transparent, 1080 x 1080).
import { mkdirSync, writeFileSync } from "node:fs";
import { open, settle, clickText, stageViewer, grabCanvas, confirmModel, sleep } from "./lib.mjs";

const out = process.argv[2];
const only = process.argv[3]; // "A", "B", "S" ou rien pour tout
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const SEL = ".viewer-3d-preview canvas";
const FPS = 30;

const { browser, page } = await open();
await settle(page, 8000, 10000);
await clickText(page, "Commencer");
await settle(page, 1000, 2000);
await clickText(page, "Commander ce modèle");
await settle(page, 1500, 3000);
await confirmModel(page);
await settle(page, 2000, 4000);
await clickText(page, "Terracotta");
await stageViewer(page, ".viewer-3d-preview", 1080);
await settle(page, 300, 3000);
log("prêt, compilation…");
await page.clock.runFor(1000 / FPS);
await grabCanvas(page, SEL, `${out}/warmup.png`);
log("compilé");

/** Le vase est-il affiché ? (pixels non transparents au centre) */
async function hasVase() {
  return page.evaluate((sel) => {
    const src = document.querySelector(sel);
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.drawImage(src, 0, 0, 64, 64);
    const d = ctx.getImageData(16, 16, 32, 32).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n > 50;
  }, SEL);
}

async function newVase() {
  await page.evaluate(async () => {
    const mod = await import("/vaso-shop/src/store/vase-store.ts");
    mod.useVaseStore.getState().randomize();
  });
  await page.clock.runFor(50);
  await sleep(1500);
  for (let i = 0; i < 60; i++) {
    await page.clock.runFor(50);
    await sleep(500);
    if (await hasVase()) return;
  }
  throw new Error("vase non affiché");
}

async function shoot(dir, count) {
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < count; i++) {
    await page.clock.runFor(1000 / FPS);
    await grabCanvas(page, SEL, `${dir}/f${String(i).padStart(4, "0")}.png`);
  }
}

// Séquence A : génération aléatoire, 4 vases de 49 images.
if (!only || only === "A") {
  for (let v = 0; v < 4; v++) {
    await newVase();
    await shoot(`${out}/A${v}`, 49);
    log("A vase", v);
  }
}

// Séquence B : coloris, 31 images chacun (environ une mesure de la musique).
const COLORS = [
  "Bleu turquoise",
  "Jaune Pastel",
  "Vert mai RAL 6017",
  "Violet RAL 4008",
  "Orange fluo",
  "Noir mat",
  "Terracotta",
];
if (!only || only === "B") {
  await newVase();
  for (const [index, color] of COLORS.entries()) {
    await clickText(page, color);
    await page.clock.runFor(100);
    await shoot(`${out}/B${index}`, 31);
    log("B", color);
  }
}

// Plan S : comparaison de taille, plein cadre 1920 x 1080.
if (!only || only === "S") {
  await page.addStyleTag({
    content: `.viewer-3d-preview{display:none!important}
    .shop-size-compare-canvas{position:fixed!important;left:0!important;top:0!important;width:1920px!important;height:1080px!important;z-index:2147483001!important;border-radius:0!important}`,
  });
  await clickText(page, "Se rendre compte de la taille");
  await settle(page, 1500, 15000);
  for (let i = 0; i < 20; i++) {
    await page.clock.runFor(100);
    await sleep(500);
  }
  await page.snap(`${out}/size.png`, { x: 0, y: 0, width: 1920, height: 1080 });
  log("S ok");
}

writeFileSync(`${out}/DONE`, "ok");
await browser.close();
