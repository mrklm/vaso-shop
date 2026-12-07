// Génère les éléments graphiques du teaser (PNG 1920 x 1080, transparents sauf fonds).
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const out = process.argv[2];
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = resolve(HERE, "..");
mkdirSync(out, { recursive: true });
const dataUrl = (path, mime = "image/jpeg") =>
  `data:${mime};base64,${readFileSync(path).toString("base64")}`;
const hero = (name) => dataUrl(`${SITE}/public/images/hero/${name}`);
const logo = dataUrl(`${SITE}/src/assets/shop/workshop-vaso.png`, "image/png");
const qr = dataUrl(`${HERE}/assets/qrcode-vaso-shop.png`, "image/png");

const CSS = `
  *{box-sizing:border-box;margin:0}
  html,body{width:1920px;height:1080px;background:transparent;overflow:hidden}
  body{font-family:"Noto Sans",sans-serif;color:#2f251e}
  .serif{font-family:"Noto Serif Display","Noto Serif",serif}
  .kicker{font-size:26px;letter-spacing:.32em;font-weight:700;color:#9a5a32;text-transform:uppercase}
  .h{font-family:"Noto Serif Display","Noto Serif",serif;font-weight:600;font-size:84px;line-height:1.04;color:#2a1f18}
  .sub{font-size:36px;line-height:1.35;color:#6b5a4d;margin-top:26px}
  .accent{display:block;width:92px;height:6px;border-radius:3px;background:linear-gradient(90deg,#e88900,#c4643a);margin:34px 0 0}
  .col{position:absolute;left:150px;top:0;bottom:0;width:700px;display:flex;flex-direction:column;justify-content:center}
`;

const cards = {
  // Fond commun : crème chaud + médaillon clair, comme la page d'accueil du site.
  bg: { opaque: true, html: `
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 25% 20%,#fbf6ef 0,#f3e9dc 55%,#eadcc8 100%)"></div>
    <div style="position:absolute;left:1440px;top:540px;width:900px;height:900px;margin:-450px 0 0 -450px;border-radius:50%;
      background:radial-gradient(circle at 40% 35%,#fffdf9 0,#f8f0e5 60%,#efe2d0 100%);
      box-shadow:0 40px 120px rgb(93 58 37 / 16%),inset 0 0 0 14px rgb(255 255 255 / 55%)"></div>` },
  t1: { html: `<div class="col"><p class="kicker">Atelier VASO</p>
    <p class="h" style="margin-top:28px">Des vases<br>imprimés en 3D</p><span class="accent"></span>
    <p class="sub">Fabriqués à la demande,<br>dans notre atelier en Bretagne.</p></div>` },
  t2: { html: `<div class="col"><p class="kicker">Génération aléatoire</p>
    <p class="h" style="margin-top:28px">Chaque vase<br>est généré<br>aléatoirement</p><span class="accent"></span>
    <p class="sub">Un algorithme dessine une<br>nouvelle forme à chaque clic.</p></div>` },
  t3: { html: `<div class="col"><p class="kicker">Modèle unique</p>
    <p class="h" style="margin-top:28px">Une forme<br>unique</p><span class="accent"></span>
    <p class="sub">Jamais deux fois la même.<br>Générez un vase unique.</p></div>` },
  t4: { html: `<div class="col"><p class="kicker">15 coloris</p>
    <p class="h" style="margin-top:28px">Du PLA<br>produit<br>en France</p><span class="accent"></span>
    <p class="sub">Fabriqué en Loire-Atlantique,<br>près de Nantes.</p></div>` },
  t5: { html: `<div class="col"><p class="kicker">Bioplastique végétal</p>
    <p class="h" style="margin-top:28px">Issu de<br>l'amidon<br>de maïs</p><span class="accent"></span>
    <p class="sub">Un PLA d'origine végétale,<br>pour des vases durables.</p></div>` },
  // Plaque sur la scène de comparaison de taille.
  t6: { html: `<div style="position:absolute;right:110px;top:90px;padding:44px 56px 48px;border-radius:30px;
      background:rgb(255 252 247 / 88%);box-shadow:0 24px 70px rgb(38 29 22 / 18%);backdrop-filter:blur(6px)">
    <p class="kicker">Taille réelle</p>
    <p class="h" style="margin-top:20px;font-size:68px">Visualisez sa taille</p>
    <p class="sub" style="margin-top:16px;font-size:32px">À côté d'une bouteille et d'un verre,<br>avant de commander.</p></div>` },
  // Carton final : identité à gauche, QR code à droite.
  end: { opaque: true, html: `
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 35% 30%,#fbf6ef 0,#f3e9dc 55%,#eadcc8 100%)"></div>
    <div style="position:absolute;left:170px;top:0;bottom:0;width:900px;display:flex;flex-direction:column;justify-content:center">
      <div style="display:flex;align-items:center;gap:34px">
        <img src="${logo}" style="width:150px;height:150px;border-radius:26px;box-shadow:0 20px 50px rgb(38 29 22 / 25%)">
        <p class="h" style="font-size:96px">Atelier VASO</p>
      </div>
      <span class="accent" style="margin-top:44px"></span>
      <p class="sub" style="margin-top:30px;font-size:42px;color:#4e4036">Générez votre vase unique en ligne</p>
      <p style="margin-top:22px;font-size:44px;font-weight:700;color:#9a5a32;letter-spacing:.02em">mrklm.github.io/vaso-shop</p>
      <div style="display:flex;gap:22px;margin-top:58px">
        ${["2.jpg", "7.jpg", "8.jpg", "11.jpg", "12.jpg", "13.jpg"].map((f) => `<div style="width:118px;height:118px;border-radius:50%;overflow:hidden;
          box-shadow:0 12px 30px rgb(38 29 22 / 18%);border:5px solid #fffaf3"><img src="${hero(f)}" style="width:100%;height:100%;object-fit:cover"></div>`).join("")}
      </div>
    </div>
    <div style="position:absolute;right:190px;top:50%;transform:translateY(-50%);width:520px;padding:44px 44px 34px;border-radius:36px;
      background:#fffdf9;box-shadow:0 30px 80px rgb(38 29 22 / 20%);text-align:center">
      <img src="${qr}" style="width:432px;height:432px;display:block;image-rendering:pixelated">
      <p style="margin-top:26px;font-size:34px;font-weight:700;color:#2a1f18">Scannez-moi</p>
      <p style="margin-top:6px;font-size:26px;color:#6b5a4d">pour créer votre vase</p>
    </div>
    <p style="position:absolute;bottom:40px;width:100%;text-align:center;font-size:24px;color:#8a7868">Musique : Klm – Calma</p>` },
};

// Photos d'ouverture, dans un médaillon (même place que le médaillon du fond).
for (const [i, f] of ["2.jpg", "9.jpg", "11.jpg"].entries()) {
  cards[`photo${i}`] = { html: `<div style="position:absolute;left:1440px;top:540px;width:860px;height:860px;margin:-430px 0 0 -430px;
    border-radius:50%;overflow:hidden"><img src="${hero(f)}" style="width:100%;height:100%;object-fit:cover"></div>` };
}

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [name, card] of Object.entries(cards)) {
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${card.html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${name}.png`, omitBackground: !card.opaque });
  console.log("ok", name);
}
await browser.close();
