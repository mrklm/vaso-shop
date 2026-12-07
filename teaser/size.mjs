// Image fixe de la comparaison de taille, plein cadre 1920 x 1080, vase terracotta.
import { chromium } from "playwright";

const browser = await chromium.launch({
    executablePath: process.env.PW_CHROME || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
// Les autres vues 3D sont masquées : elles ne consomment plus de calcul.
await page.addInitScript(() => {
  document.addEventListener("DOMContentLoaded", () => {
    const s = document.createElement("style");
    s.textContent = ".viewer-3d{display:none!important}";
    document.head.appendChild(s);
  });
});
await page.goto("http://localhost:5199/vaso-shop/");
await page.getByRole("button", { name: "Commencer" }).click({ timeout: 60000 });
await page.getByRole("button", { name: "Commander ce modèle" }).first().click({ timeout: 60000 });
const radio = page.locator('input[name="solifloreChoice"][value="no"]');
if (await radio.count()) await radio.check();
await page.getByRole("button", { name: "Je valide ce modèle" }).click({ timeout: 60000 });
await page.getByRole("button", { name: "Terracotta" }).first().click({ timeout: 60000 });
log("couleur ok");
await page.addStyleTag({
  content: `.shop-size-compare-canvas{position:fixed!important;left:0!important;top:0!important;width:1920px!important;height:1080px!important;z-index:2147483001!important;border-radius:0!important}`,
});
await page.getByRole("button", { name: "Se rendre compte de la taille" }).first().click({ timeout: 60000 });
await page.waitForFunction(
  () => !document.querySelector(".shop-size-compare-canvas .shop-mesh-loading"),
  null,
  { timeout: 180000 },
);
await page.waitForTimeout(8000);
log("capture");
await page.screenshot({ path: process.argv[2] + "/size.png", timeout: 600000 });
log("ok");
await browser.close();
