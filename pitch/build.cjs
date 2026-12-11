// Renders pitch/deck.html to Fundora-pitch-en.pdf and Fundora-pitch-es.pdf with
// headless Chrome. Needs playwright-core and a local Chrome:
//   npm i -g playwright-core && node pitch/build.cjs [chrome path]
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

(async () => {
  const executablePath = process.argv[2] || process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const browser = await chromium.launch({ executablePath });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const lang of ["en", "es"]) {
    await page.goto(`${pathToFileURL(path.join(__dirname, "deck.html")).href}?lang=${lang}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const out = path.join(__dirname, `Fundora-pitch-${lang}.pdf`);
    await page.pdf({ path: out, width: "1920px", height: "1080px", printBackground: true, preferCSSPageSize: true });
    console.log(out);
  }
  await browser.close();
})();
