/**
 * Capture install-prompt screenshots for the PWA manifest.
 * Usage: npm run preview   (in one terminal)
 *        npm run screenshots
 */
import { mkdir } from 'node:fs/promises';

import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT_DIR = new URL('../public/screenshots/', import.meta.url);

await mkdir(OUT_DIR, { recursive: true });

const browser = await chromium.launch();

async function capture(name, viewport, fullPage = false) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.hero');
    // Let fonts settle and dismiss the one-off "Offline ready" toast if it shows up.
    await page.waitForTimeout(1400);
    const toastClose = page.locator('.toast__close');
    if (await toastClose.count()) {
        await toastClose
            .first()
            .click()
            .catch(() => {});
    }
    await page.waitForTimeout(3500);
    await page.screenshot({ path: new URL(name, OUT_DIR).pathname, fullPage });
    await context.close();
}

await capture('desktop-wide.png', { width: 1280, height: 720 });
await capture('mobile-narrow.png', { width: 390, height: 844 });

await browser.close();
console.log('Saved public/screenshots/desktop-wide.png and mobile-narrow.png');
