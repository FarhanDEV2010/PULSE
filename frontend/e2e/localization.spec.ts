import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

const messages: Record<string, string> = JSON.parse(readFileSync('src/locales/fa.json', 'utf8'));
const tr = (key: string) => messages[key] || key;
const destinations = ['Overview', 'Providers', 'Models', 'Benchmark Lab', 'Model DNA', 'Experiment history', 'Intelligence surfaces', 'Persian Benchmark', 'Response Diff', 'Blind Arena', 'AI Autopsy', 'Cost Optimizer', 'Regression Monitor', 'Community', 'Settings'];

async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) }))).toEqual([]);
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
async function noUntranslatedLabels(page: Page) {
  const leaks = await page.evaluate(dictionary => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const missing: string[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent?.trim() || '';
      const parent = node.parentElement;
      if (!parent || !parent.getClientRects().length || parent.closest('[aria-hidden="true"], [lang="en"]')) continue;
      if (dictionary[text] && dictionary[text] !== text) missing.push(text);
    }
    for (const element of document.querySelectorAll('[aria-label], [title], [placeholder]')) {
      for (const attr of ['aria-label', 'title', 'placeholder']) {
        const label = element.getAttribute(attr) || '';
        if (dictionary[label] && dictionary[label] !== label) missing.push(`${attr}: ${label}`);
      }
    }
    return missing;
  }, messages);
  expect(leaks).toEqual([]);
}

test('The maker introduction is bilingual, accessible, dismissible, and makes no third-party requests', async ({ page, baseURL }) => {
  const unexpected: string[] = [];
  page.on('request', request => { if (!request.url().startsWith(baseURL!) || request.url().includes('/api/')) unexpected.push(request.url()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('./');
  let intro = page.getByRole('dialog', { name: 'Meet PULSE. Meet the maker.' });
  await expect(intro).toBeVisible();
  await expect(intro.getByRole('heading', { name: 'Built with curiosity. Better with you.' })).toBeFocused();
  await expect(intro).toContainText('No model calls, saved data, or credentials');
  const links = [
    ['github.com/FarhanDEV2010', 'https://github.com/FarhanDEV2010'],
    ['Star PULSE on GitHub', 'https://github.com/FarhanDEV2010/PULSE'],
    ['Follow on X', 'https://x.com/Farhan_8947'],
    ['Ideas, feedback', 'https://github.com/FarhanDEV2010/PULSE/issues'],
  ];
  for (const [name, href] of links) {
    const link = intro.getByRole('link', { name: new RegExp(name) });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }
  await accessible(page);
  await intro.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  intro = page.getByRole('dialog', { name: tr('Meet PULSE. Meet the maker.') });
  await expect(intro).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('14px Vazirmatn', 'فارسی'))).toBe(true);
  await noUntranslatedLabels(page);
  await accessible(page);
  await intro.screenshot({ path: 'artifacts/welcome-fa-desktop.png' });
  // Native dialog prevents a second command dialog and traps keyboard focus.
  await page.keyboard.press('Control+k');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await intro.locator('.maker-feedback').focus();
  await page.keyboard.press('Tab');
  await expect(intro.getByRole('button', { name: 'Switch language to English' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: tr('Switch to light theme') }).click();
  await page.getByRole('button', { name: tr('About PULSE & the maker') }).click();
  await accessible(page);
  await page.setViewportSize({ width: 320, height: 844 });
  await noOverflow(page);
  expect(await intro.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await intro.getByRole('button', { name: 'Switch language to English' }).click();
  await expect(page.getByRole('dialog', { name: 'Meet PULSE. Meet the maker.' })).toBeVisible();
  await accessible(page);
  await page.getByRole('dialog').screenshot({ path: 'artifacts/welcome-en-mobile.png' });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'About PULSE & the maker' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Meet PULSE. Meet the maker.' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(unexpected).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('Support invitations stay lively, keyboard-friendly and optional while respecting motion preferences', async ({ page, baseURL }) => {
  const unexpected: string[] = [];
  page.on('request', request => { if (!request.url().startsWith(baseURL!) || request.url().includes('/api/')) unexpected.push(request.url()); });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('./');
  const intro = page.getByRole('dialog');
  const star = intro.getByRole('link', { name: /Star PULSE on GitHub/ });
  const follow = intro.getByRole('link', { name: /Follow on X/ });
  const icons = intro.locator('.support-icon > svg');
  await expect(star).toContainText('A little star. A real boost.');
  await expect(follow).toContainText('Builds, ideas & behind the scenes.');
  expect(await icons.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationName))).toEqual(['support-star', 'support-float']);
  const rhythm = await intro.locator('.support-cta').evaluateAll(elements => elements.map(element => {
    const animation = element.getAnimations().find(item => (item as CSSAnimation).animationName === 'support-invite')!;
    const timing = animation.effect!.getTiming();
    return { name: getComputedStyle(element).animationName, duration: timing.duration, delay: timing.delay };
  }));
  expect(rhythm.map(item => item.name)).toEqual(['support-invite', 'support-invite']);
  expect(rhythm.map(item => item.duration)).toEqual([8000, 8000]);
  expect(rhythm[1].delay - rhythm[0].delay).toBe(4000);
  // Seek exact animation frames instead of waiting through repeated cycles.
  for (const active of [0, 1]) {
    const scales = await intro.locator('.support-cta').evaluateAll((elements, active) => elements.map((element, index) => {
      const animation = element.getAnimations().find(item => (item as CSSAnimation).animationName === 'support-invite')!;
      animation.pause();
      animation.currentTime = index === active ? Number(animation.effect!.getTiming().delay) + 720 : 0;
      return parseFloat(getComputedStyle(element).scale) || 1;
    }), active);
    expect(scales[active]).toBeCloseTo(1.025, 3);
    expect(scales[1 - active]).toBe(1);
  }
  await intro.locator('.support-cta').evaluateAll(elements => elements.forEach(element => element.getAnimations().forEach(animation => animation.play())));
  for (const link of [star, follow]) {
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(await link.evaluate(element => getComputedStyle(element, '::before').animationName)).toBe('support-sheen');
    expect(await link.evaluate(element => getComputedStyle(element, '::after').animationName)).toBe('support-border');
    // Focus is as inviting as hover; no navigation or popup is started by motion.
    await link.focus();
    await expect(link).toBeFocused();
    expect(await link.evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none');
    expect(await link.locator('.support-icon > svg').evaluate(element => getComputedStyle(element).animationPlayState)).toBe('paused');
    expect(await link.evaluate(element => getComputedStyle(element, '::after').animationPlayState)).toBe('paused');
    expect(await intro.locator('.support-cta').evaluateAll(elements => elements.map(element => getComputedStyle(element).animationPlayState))).toEqual(['paused', 'paused']);
  }
  await intro.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  await page.getByRole('button', { name: 'Pause animations', exact: true }).click();
  await page.getByRole('button', { name: 'About PULSE & the maker', exact: true }).click();
  expect(await icons.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationPlayState))).toEqual(['paused', 'paused']);
  expect(await star.evaluate(element => getComputedStyle(element, '::before').animationPlayState)).toBe('paused');
  expect(await star.evaluate(element => getComputedStyle(element, '::after').animationPlayState)).toBe('paused');
  expect(await star.evaluate(element => getComputedStyle(element).animationPlayState)).toBe('paused');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Resume animations', exact: true }).click();
  await page.getByRole('button', { name: 'About PULSE & the maker', exact: true }).click();
  await expect(intro.locator('[data-autofocus]')).toBeFocused();
  expect(await icons.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationPlayState))).toEqual(['running', 'running']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await icons.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationName))).toEqual(['none', 'none']);
  for (const link of [star, follow]) {
    expect(await link.evaluate(element => getComputedStyle(element, '::before').animationName)).toBe('none');
    expect(await link.evaluate(element => getComputedStyle(element, '::after').animationName)).toBe('none');
    expect(await link.evaluate(element => getComputedStyle(element).animationName)).toBe('none');
    expect(await link.evaluate(element => getComputedStyle(element).scale)).toBe('none');
    await link.focus();
    expect(await link.evaluate(element => getComputedStyle(element).transform)).toBe('none');
  }
  await intro.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await expect(intro.locator('.star-support')).toContainText(tr('A little star. A real boost.'));
  await expect(intro.locator('.x-follow')).toContainText(tr('Builds, ideas & behind the scenes.'));
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') {
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: tr('Switch to light theme') }).click();
      await page.getByRole('button', { name: tr('About PULSE & the maker') }).click();
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await accessible(page);
    await intro.screenshot({ path: `artifacts/support-${theme}-fa.png` });
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 900 });
      await noOverflow(page);
      expect(await intro.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      for (const link of [intro.locator('.star-support'), intro.locator('.x-follow')]) {
        expect(await link.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      }
    }
  }
  expect(unexpected).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('Every surface and its controls round trip between English and Persian without losing their destination', async ({ page, baseURL }) => {
  const unexpected: string[] = [];
  const errors: string[] = [];
  page.on('request', request => { if (!request.url().startsWith(baseURL!) || request.url().includes('/api/')) unexpected.push(request.url()); });
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  for (const name of destinations) {
    await page.locator('.sidebar').getByRole('button', { name, exact: true }).click();
    const english = await page.locator('.page-scene').innerText();
    await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
    await expect(page.getByRole('heading', { name: tr(name), exact: true, level: 1 })).toBeVisible();
    await expect(page).toHaveTitle(`PULSE — ${tr(name)}`);
    await noUntranslatedLabels(page);
    for (const tab of await page.getByRole('tab').all()) {
      await tab.click();
      await noUntranslatedLabels(page);
    }
    for (const summary of await page.locator('details > summary').all()) {
      if (await summary.locator('..').getAttribute('open') !== null) continue;
      await summary.click();
      await noUntranslatedLabels(page);
    }
    await expect(page.locator('input, textarea, form')).toHaveCount(0);
    await page.getByRole('button', { name: 'Switch language to English' }).click();
    // Return controls to their original state, then compare original copy.
    const tabs = page.getByRole('tab');
    if (await tabs.count()) await tabs.first().click();
    if (name === 'AI Autopsy') for (const summary of (await page.locator('details > summary').all()).slice(1)) await summary.click();
    if (name === 'Regression Monitor' || name === 'Community') for (const summary of await page.locator('details > summary').all()) await summary.click();
    expect(await page.locator('.page-scene').innerText()).toBe(english);
  }
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await page.getByRole('button', { name: tr('Search navigation') }).click();
  let input = page.getByRole('combobox', { name: tr('Find a page') });
  await input.fill('بهينه'); // Arabic yeh is normalized for search.
  await input.press('Enter');
  await expect(page.getByRole('heading', { name: tr('Cost Optimizer'), exact: true, level: 1 })).toBeVisible();
  await page.getByRole('tab', { name: tr('Quality first') }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: tr('Latency first') })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: tr('Quality first') })).toBeFocused();
  await page.getByRole('button', { name: tr('Search navigation') }).click();
  input = page.getByRole('combobox', { name: tr('Find a page') });
  await input.fill('Model DNA');
  await input.press('Enter');
  await page.getByRole('tab', { name: tr('Latency'), exact: true }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: tr('Reliability') })).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText(tr('Did the request succeed?'));
  await page.getByRole('button', { name: tr('About this demo') }).click();
  await noUntranslatedLabels(page);
  await expect(page.getByRole('dialog')).toContainText(tr('Do not enter workspace tokens or provider keys here.'));
  await page.keyboard.press('Escape');
  expect(unexpected).toEqual([]);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('Persian layouts pass both-theme accessibility, mobile reflow and RTL drawer focus checks', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('dialog').getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await page.getByRole('button', { name: tr('Explore PULSE'), exact: true }).click();
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') await page.getByRole('button', { name: tr('Switch to light theme') }).click();
    for (const name of destinations) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.locator('.sidebar').getByRole('button', { name: tr(name), exact: true }).click();
      await accessible(page);
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await noOverflow(page);
      }
    }
  }
  await page.getByRole('button', { name: tr('Search navigation') }).click();
  await page.getByRole('combobox', { name: tr('Find a page') }).fill(tr('Methodology'));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: tr('Methodology'), level: 1, exact: true })).toBeVisible();
  await noUntranslatedLabels(page);
  await accessible(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const open = page.getByRole('button', { name: tr('Open navigation') });
  await open.click();
  const drawer = page.locator('.sidebar');
  expect(await drawer.evaluate(element => Math.round(element.getBoundingClientRect().right))).toBe(390);
  await expect(drawer.getByRole('button', { name: tr('PULSE home') })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(drawer.getByRole('link', { name: tr('Source code') })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
});

test('Pulse motion never holds mid-cycle, respects pause and reduced motion, and DNA stays visible in light mode', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Explore PULSE', exact: true }).click();
  const offsets = await page.locator('.core-wave').evaluate(element => {
    const animation = element.getAnimations()[0];
    animation.pause();
    return [0, 400, 800, 1200, 1600, 2000, 2400, 2800, 3199].map(time => {
      animation.currentTime = time;
      return parseFloat(getComputedStyle(element).strokeDashoffset);
    });
  });
  for (let i = 1; i < offsets.length; i++) expect(offsets[i - 1] - offsets[i]).toBeGreaterThan(12);
  await expect(page.locator('.core-wave')).toHaveCSS('animation-timing-function', 'linear');
  await expect(page.locator('.core-signal')).toHaveCSS('transform', 'none');
  await page.getByRole('button', { name: 'Model DNA', exact: true }).click();
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('.dna-art')).toBeVisible();
  await expect(page.locator('.dna-art .signal-gradient-center')).toHaveCSS('stop-color', 'rgb(66, 110, 50)');
  await expect(page.locator('.dna-art .core-wave')).toHaveCSS('stroke', 'rgb(53, 92, 32)');
  await page.getByRole('button', { name: 'Pause animations' }).click();
  await expect(page.locator('.core-wave')).toHaveCSS('animation-play-state', 'paused');
  await page.locator('.dna-stage').screenshot({ path: 'artifacts/dna-light-en.png' });
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await page.locator('.dna-stage').screenshot({ path: 'artifacts/dna-light-fa.png' });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.dna-art')).toBeVisible();
    expect(await page.locator('.dna-art').evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThan(280);
    await noOverflow(page);
  }
  await page.getByRole('button', { name: tr('Resume animations') }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.core-wave')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.core-wave')).toHaveCSS('stroke-dasharray', 'none');
});
