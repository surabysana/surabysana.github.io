# Sura by Sana

Sana Quidwai’s personal culinary portfolio and an archive of selected projects. The site is static. It contains a correspondence link and an optional public Google Forms embed.

## Development

The site lives in `public/`. Open `public/index.html` to preview it locally. All project cards remain visible with JavaScript disabled. JavaScript adds the category filter and keyboard-accessible gallery viewer. Project notes use native HTML disclosures, and the gallery thumbnails link to each photograph if JavaScript is disabled.

The smoke tests use Node 24 and Playwright 1.62.1.

```sh
npm install --no-save --ignore-scripts --no-audit --no-fund playwright@1.62.1
npx playwright install chromium
node scripts/qa.mjs
```

Pull requests run the checks without deploying. A successful run on `main` uploads only `public/` to GitHub Pages. To run the same smoke test on a published URL, set `PAGES_BASE_URL` to the website URL.

## Correspondence

Email remains available in the contact section. The public responder address in `public/contact-config.js` opens the Google Form for portfolio correspondence. The form loads only after a visitor chooses to open it. Keep the response spreadsheet, editor URLs and authentication information private.
