// Renders icons and store graphics from the vector art below. Needs Playwright.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const listings = JSON.parse(readFileSync('store/listings.json'));

const GAMES = {
  cay: {
    bg: ['#2aa6a6', '#145e61'],
    art: `<ellipse cx="512" cy="820" rx="300" ry="78" fill="#8e1f14"/><ellipse cx="512" cy="794" rx="300" ry="72" fill="#e0493a"/><ellipse cx="512" cy="788" rx="196" ry="40" fill="#fff" opacity=".9"/>
<path d="M322 190C452 400 466 480 362 634C296 738 376 800 512 800C648 800 728 738 662 634C558 480 572 400 702 190Z" fill="#eaf8fc" stroke="#fff" stroke-width="22"/>
<path d="M424 380C466 470 450 540 380 644C332 722 402 776 512 776C622 776 692 722 644 644C574 540 558 470 600 380Z" fill="#c4501a"/><ellipse cx="512" cy="380" rx="88" ry="20" fill="#f08a34"/>
<path d="M322 190H702" stroke="#ffc61a" stroke-width="30" stroke-linecap="round"/><path d="M384 250C452 370 476 440 462 500" stroke="#fff" stroke-width="34" fill="none" stroke-linecap="round"/>
<path d="M480 150q-40-40 0-80M566 150q-40-40 0-80" stroke="#fff" stroke-width="22" fill="none" stroke-linecap="round" opacity=".7"/>`,
  },
  coffee: {
    bg: ['#ffc27a', '#d9702a'],
    art: `<path d="M690 420C860 420 850 690 650 690" stroke="#fff" stroke-width="66" fill="none"/>
<path d="M270 300H740L690 790Q684 840 634 840H376Q326 840 320 790Z" fill="#fff6e6" stroke="#6f3e1a" stroke-width="22" stroke-linejoin="round"/>
<path d="M300 480H710L690 690H320Z" fill="#0f8f7a"/><circle cx="505" cy="585" r="78" fill="#fff6e6"/><ellipse cx="505" cy="585" rx="34" ry="50" fill="#6f3e1a"/><path d="M505 540q-26 45 0 90" stroke="#fff6e6" stroke-width="10" fill="none"/>
<ellipse cx="505" cy="300" rx="238" ry="44" fill="#8a5130" stroke="#6f3e1a" stroke-width="22"/>
<path d="M430 220q-55-55 0-110M580 220q-55-55 0-110" stroke="#fff" stroke-width="34" fill="none" stroke-linecap="round"/>`,
  },
  basket: {
    bg: ['#bfe9fb', '#57b4e4'],
    art: `<path d="M512 0V300" stroke="#8a5626" stroke-width="24"/><path d="M262 520Q512 70 762 520" stroke="#8a5626" stroke-width="42" fill="none"/>
<circle cx="380" cy="500" r="110" fill="#e8412c"/><ellipse cx="530" cy="450" rx="130" ry="100" fill="#d98a32"/><path d="M470 420l40 50M540 405l40 50" stroke="#ffd690" stroke-width="22" stroke-linecap="round"/><circle cx="655" cy="505" r="100" fill="#6cbb35"/>
<path d="M230 520H794L718 830Q708 866 670 866H354Q316 866 306 830Z" fill="#c98a4b" stroke="#7d4a1e" stroke-width="24" stroke-linejoin="round"/>
<path d="M262 630H762M290 740H734M380 530L412 860M512 530V860M644 530L612 860" stroke="#7d4a1e" stroke-width="18"/><ellipse cx="512" cy="520" rx="292" ry="40" fill="#e0493a"/>`,
  },
};

const svg = (inner, size = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${inner}</svg>`;
const gradient = ([a, b]) => `<defs><radialGradient id="g" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#g)"/>`;
const font = `data:font/ttf;base64,${readFileSync('node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf').toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage();
async function render(path, width, height, html, transparent = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>@font-face{font-family:B;src:url(${font})}html,body{margin:0;background:transparent}svg{display:block}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: transparent });
}

for (const [id, { bg, art }] of Object.entries(GAMES)) {
  mkdirSync(`assets/games/${id}`, { recursive: true });
  mkdirSync(`store/${id}`, { recursive: true });
  await render(`assets/games/${id}/icon.png`, 1024, 1024, svg(gradient(bg) + art));
  // Android crops adaptive icons to the middle two thirds.
  await render(`assets/games/${id}/adaptive.png`, 1024, 1024, svg(`<g transform="translate(195 195) scale(.62)">${art}</g>`), true);
  await render(`store/${id}/play-icon-512.png`, 512, 512, svg(gradient(bg) + art, 512));
  for (const lang of ['tr', 'en']) {
    const { name, short } = listings[id][lang];
    await render(`store/${id}/feature-${lang}.png`, 1024, 500, `<div style="width:1024px;height:500px;display:flex;align-items:center;background:linear-gradient(135deg,${bg[0]},${bg[1]});font-family:B;color:#fff;text-shadow:0 4px 0 #0006">
<div style="margin-left:40px">${svg(art, 400)}</div><div style="margin:0 40px"><div style="font-size:74px;line-height:1">${name}</div><div style="font-size:31px;line-height:1.25;margin-top:16px">${short}</div></div></div>`);
  }
}
await browser.close();
