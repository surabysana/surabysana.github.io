import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const source = process.env.PAGES_BASE_URL
  ? new URL(process.env.PAGES_BASE_URL)
  : pathToFileURL(path.resolve(process.env.PAGES_ROOT || "public") + path.sep);
const entry = source.protocol === "file:" ? new URL("index.html", source) : source;
const playwrightModule = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(playwrightModule ? pathToFileURL(path.resolve(playwrightModule)).href : "playwright");
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
});
const runInteractive = process.env.QA_BASELINE !== "1";
const viewports = [320, 390, 768, 1024, 1440];
const email = "mailto:surabysana@gmail.com";
const form = "https://docs.google.com/forms/d/e/portfolio_qa_fixture/viewform";

async function openPage(page) {
  const response = await page.goto(entry.href, { waitUntil: "load" });
  if (source.protocol !== "file:") assert(response?.ok(), "The Pages URL must serve a successful response");
  await page.locator("main h1").waitFor();
}

async function checkPortfolio(page, width) {
  const pageErrors = [];
  const ownHttpErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("response", response => {
    const url = new URL(response.url());
    if (source.protocol !== "file:" && url.origin === source.origin && response.status() >= 400) {
      ownHttpErrors.push(`${response.status()} ${url.pathname}`);
    }
  });
  await openPage(page);
  assert.match(await page.title(), /Sura by Sana/i);
  assert.equal(await page.locator("main h1").count(), 1);
  assert.equal(await page.locator(`a[href="${email}"]`).count(), 1);
  assert.equal(await page.locator("[data-contact-form] iframe").count(), 0);
  const structure = await page.evaluate(() => ({
    css: document.styleSheets.length,
    horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
    allTargetsExist: [...document.querySelectorAll('a[href^="#"]:not([href="#"])')]
      .every(link => Boolean(document.getElementById(decodeURIComponent(link.hash.slice(1))))),
    reducedMotion: getComputedStyle(document.documentElement).scrollBehavior
  }));
  assert(structure.css > 0, "The portfolio stylesheet must load");
  assert(structure.horizontalOverflow <= 1, `The layout must fit a ${width}px viewport`);
  assert(structure.allTargetsExist, "Every same-page link must resolve");
  assert.equal(structure.reducedMotion, "auto", "Reduced-motion mode must disable smooth scrolling");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Skip to content");
  await page.keyboard.press("Enter");
  await page.waitForURL(url => url.hash === "#content", { timeout: 5000 });
  await page.getByRole("link", { name: "Explore selected work" }).click();
  await page.waitForURL(url => url.hash === "#work", { timeout: 5000 });
  const logo = page.locator("header .brand-logo");
  await logo.evaluate(image => image.decode());
  assert.match(await logo.getAttribute("src"), /sura-brand-logo\.avif$/);
  const palette = await page.evaluate(() => ({
    paper: getComputedStyle(document.body).backgroundColor,
    hero: getComputedStyle(document.querySelector(".hero")).backgroundColor
  }));
  assert.deepEqual(palette, { paper: "rgb(237, 224, 212)", hero: "rgb(127, 85, 57)" });

  const cards = page.locator("#work .project");
  const visibleCards = page.locator("#work .project:visible");
  assert.equal(await cards.count(), 4);
  if (runInteractive) {
    for (const [name, expected] of [["All", 4], ["Tastings", 3], ["Workshops", 1], ["All", 4]]) {
      const control = page.getByRole("button", { name, exact: true });
      await control.focus();
      await page.keyboard.press("Enter");
      assert.equal(await visibleCards.count(), expected, `${name} must show ${expected} project cards`);
      assert.equal(await control.getAttribute("aria-pressed"), "true", `${name} must announce selection`);
    }
    const disclosure = visibleCards.first().locator("details").first();
    const summary = disclosure.locator("summary");
    await summary.focus();
    assert.equal(await disclosure.getAttribute("open"), null);
    await page.keyboard.press("Enter");
    assert.notEqual(await disclosure.getAttribute("open"), null);
    assert(await summary.evaluate(element => element === document.activeElement));
    await page.keyboard.press("Enter");
    assert.equal(await disclosure.getAttribute("open"), null);
  }

  for (const image of await page.locator("main img:visible").all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(element => element.decode());
    assert(await image.evaluate(element => element.complete && element.naturalWidth > 0), "A visible image failed to decode");
    assert.notEqual(await image.getAttribute("alt"), null, "Every visible image needs an alt attribute");
  }
  if (runInteractive && (width === 390 || width === 1440)) {
    const gallery = page.locator("#gallery");
    const photos = gallery.locator("[data-gallery-link]");
    const controls = gallery.getByRole("group", { name: "Filter gallery photos" });
    const visible = gallery.locator("figure.photo-card:visible");
    assert.equal(await photos.count(), 16);
    assert.equal(await gallery.locator(".photo-source time").count(), 8);
    for (const [name, expected] of [["Plated food", 7], ["Kitchen practice", 5], ["Ingredients", 3], ["Table settings", 1]]) {
      const button = controls.getByRole("button", { name, exact: true });
      await button.click();
      assert.equal(await visible.count(), expected);
      assert.equal(await button.getAttribute("aria-pressed"), "true");
    }
    const single = visible.first().locator("[data-gallery-link]");
    await single.click();
    const viewer = page.getByRole("dialog", { name: "Photo gallery" });
    await viewer.waitFor();
    assert.match(await viewer.getByRole("status").textContent(), /Photo 1 of 1/);
    assert(await viewer.getByRole("button", { name: "Next", exact: true }).isDisabled());
    await page.keyboard.press("Escape");
    await viewer.waitFor({ state: "hidden" });
    assert(await single.evaluate(link => link === document.activeElement));
    await controls.getByRole("button", { name: "All photos", exact: true }).click();
    assert.equal(await visible.count(), 16);
    const first = photos.first();
    await first.focus();
    await page.keyboard.press("Enter");
    await viewer.waitFor();
    assert.match(await viewer.getByRole("status").textContent(), /Photo 1 of 16/);
    await page.keyboard.press("ArrowRight");
    assert.match(await viewer.getByRole("status").textContent(), /Photo 2 of 16/);
    await viewer.getByRole("button", { name: "Previous", exact: true }).click();
    assert.match(await viewer.getByRole("status").textContent(), /Photo 1 of 16/);
    await page.keyboard.press("Escape");
    await viewer.waitFor({ state: "hidden" });
    assert(await first.evaluate(link => link === document.activeElement));
  }
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(ownHttpErrors, []);
}

async function checkContact(page, configuredUrl, isAllowed) {
  await page.addInitScript(value => {
    Object.defineProperty(window, "suraContactForm", { get: () => value, set() {} });
  }, configuredUrl);
  let fixtureRequests = 0;
  await page.route("https://docs.google.com/forms/**", async route => {
    fixtureRequests++;
    await route.fulfill({ status: 200, contentType: "text/html", body: "<title>QA fixture</title><p>QA fixture</p>" });
  });
  await openPage(page);
  const contact = page.locator("[data-contact-form]");
  const formControl = contact.getByRole("button", { name: /open contact form/i });
  assert.equal(await contact.locator("iframe").count(), 0, "The form must wait for an explicit click");
  assert.equal(fixtureRequests, 0);
  assert.equal(await page.locator(`a[href="${email}"]`).count(), 1, "Email is the correspondence fallback");
  if (isAllowed) {
    await formControl.click();
    const iframe = contact.locator("iframe");
    assert.equal(await iframe.getAttribute("src"), form + "?embedded=true");
    assert(await iframe.getAttribute("title"));
    await iframe.contentFrame().getByText("QA fixture", { exact: true }).waitFor();
    assert.equal(fixtureRequests, 1);
  } else {
    assert.equal(await formControl.count(), 0, "Unsupported form URLs must be ignored");
  }
}

async function checkSections(page, width) {
  const linksUrl = new URL("links/index.html", new URL(".", entry));
  await page.goto(linksUrl.href, { waitUntil: "load" });
  await page.getByRole("heading", { name: "Sura by Sana", exact: true }).waitFor();
  const links = page.getByRole("list", { name: "Sura by Sana links" });
  const profileLogo = page.locator(".link-heading img");
  await profileLogo.evaluate(image => image.decode());
  assert.match(await profileLogo.getAttribute("src"), /sura-brand-logo\.avif$/);
  for (const [name, target] of [["Book a table", "../book/"], ["Sample menus", "../menus/"]]) {
    assert.equal(await links.getByRole("link", { name: new RegExp(name) }).getAttribute("href"), target);
  }
  assert.match(await links.getByRole("link", { name: /Portfolio/ }).getAttribute("href"), /index\.html$/);
  assert.match(await links.getByRole("link", { name: /Photo gallery/ }).getAttribute("href"), /#gallery$/);
  assert.match(await links.getByRole("link", { name: /Get in touch/ }).getAttribute("href"), /#contact$/);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await links.getByRole("link", { name: /The pantry/ }).click();
  await page.getByRole("heading", { name: "The pantry", exact: true }).waitFor();
  assert.equal(await page.locator(".pantry-card").count(), 3);
  for (const heading of ["Chili pickle", "Green parsley sauce", "Tamarind sauce"]) {
    assert.equal(await page.getByRole("heading", { name: heading, exact: true }).count(), 1);
  }
  const first = page.locator(".pantry-card details").first();
  await first.locator("summary").focus();
  await page.keyboard.press("Enter");
  assert.notEqual(await first.getAttribute("open"), null);
  assert.equal(await page.locator("form, [data-price]").count(), 0, "The pantry is a showcase");
  assert.match(
    await page.getByRole("link", { name: /Request a sauce order/ }).getAttribute("href"),
    /^https:\/\/docs\.google\.com\/forms\/d\/e\/[^/]+\/viewform$/
  );
  for (const photo of await page.locator("main img").all()) {
    await photo.scrollIntoViewIfNeeded();
    await photo.evaluate(element => element.decode());
    assert(await photo.evaluate(element => element.naturalWidth > 0));
    assert(await photo.getAttribute("alt"));
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const base = new URL(".", entry);
  await page.goto(new URL("book/index.html", base).href, { waitUntil: "load" });
  await page.getByRole("heading", { name: "Book a table", exact: true }).waitFor();
  assert.match(
    await page.getByRole("link", { name: "Open the booking form" }).getAttribute("href"),
    /^https:\/\/docs\.google\.com\/forms\/d\/e\/[^/]+\/viewform$/
  );
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto(new URL("menus/index.html", base).href, { waitUntil: "load" });
  await page.getByRole("heading", { name: "Sample menus", exact: true }).waitFor();
  assert.equal(await page.locator(".sample-menu-list article").count(), 3);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(`PASS ${width}px links, gallery branding, pantry, booking and sample menus`);
}

try {
  for (const width of viewports) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    try {
      await checkPortfolio(page, width);
      console.log(`PASS ${width}px portfolio navigation, media, ${runInteractive ? "filter, disclosures, " : ""}and accessibility smoke`);
    } finally {
      await page.close();
    }
  }
  for (const [url, allowed] of [[form, true], ["https://example.com/forms/d/e/example/viewform", false]]) {
    const page = await browser.newPage();
    try {
      await checkContact(page, url, allowed);
      console.log(`PASS correspondence ${allowed ? "fixture" : "invalid URL handling"}`);
    } finally {
      await page.close();
    }
  }
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    try {
      await checkSections(page, width);
    } finally {
      await page.close();
    }
  }
  if (runInteractive) {
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      await openPage(page);
      const cards = page.locator("#work .project:visible");
      assert.equal(await cards.count(), 4);
      assert.equal(await page.getByRole("group", { name: "Filter projects" }).count(), 0);
      assert.equal(await page.getByRole("group", { name: "Filter gallery photos" }).count(), 0);
      assert.equal(await page.locator("#gallery [data-gallery-link]:visible").count(), 16);
      const details = cards.first().locator("details").first();
      await details.locator("summary").click();
      assert.notEqual(await details.getAttribute("open"), null);
      assert.equal(await page.locator(`a[href="${email}"]`).count(), 1);
      console.log("PASS no-JavaScript fallback for project cards, native details and email");
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
