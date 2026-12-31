const assert = require('node:assert/strict');
const { before, after, beforeEach, afterEach, test } = require('node:test');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const playwright = require('playwright');

const root = join(__dirname, '..');
const assets = {
  '/': ['index.html', 'text/html'],
  '/src/header.js': ['src/header.js', 'application/javascript'],
  '/src/version.js': ['src/version.js', 'application/javascript'],
  '/images/apple-touch-icon.png': ['images/apple-touch-icon.png', 'image/png'],
  '/src/author.js': ['src/author.js', 'application/javascript'],
  '/src/main.js': ['src/main.js', 'application/javascript'],
  '/css/breadcrumbs.css': ['css/breadcrumbs.css', 'text/css'],
  '/css/main.css': ['css/main.css', 'text/css'],
  '/images/tatt61880.png': ['images/tatt61880.png', 'image/png'],
  '/images/social/x.svg': ['images/social/x.svg', 'image/svg+xml'],
  '/images/social/bluesky.svg': ['images/social/bluesky.svg', 'image/svg+xml'],
  '/images/social/github.svg': ['images/social/github.svg', 'image/svg+xml'],
  '/images/favicon.png': ['images/favicon.png', 'image/png'],
};
const settingKey = 'ff-table-settings-v1';
let server;
let browser;
let context;
let page;
let baseURL;
let errors;
const cell = (row, column) => page.locator(`button[data-row="${row}"][data-column="${column}"]`);

before(async () => {
  server = createServer(async (request, response) => {
    const asset = assets[new URL(request.url, 'http://localhost').pathname];
    if (!asset) {
      response.writeHead(404).end();
      return;
    }
    try {
      response.writeHead(200, { 'Content-Type': asset[1] });
      response.end(await readFile(join(root, asset[0])));
    } catch {
      response.writeHead(500).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${server.address().port}`;
  const engine = process.env.TEST_BROWSER || 'chromium';
  assert.ok(['chromium', 'firefox', 'webkit'].includes(engine));
  browser = await playwright[engine].launch({ headless: true, timeout: 15000 });
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
});

beforeEach(async () => {
  context = await browser.newContext({ viewport: { width: 1280, height: 1100 } });
  page = await context.newPage();
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(baseURL);
});

afterEach(async () => {
  await context.close();
  assert.deepEqual(errors, [], 'No uncaught browser errors');
});

test('every product is correct in both bases, with and without zero', async () => {
  for (const base of [16, 10]) {
    await page.locator(`.base-options label:has(input[value="${base}"])`).click();
    for (const includeZero of [false, true]) {
      await page.locator('#include-zero').setChecked(includeZero);
      const values = await page.locator('.cell-button').evaluateAll((buttons) =>
        buttons.map((button) => ({
          row: Number(button.dataset.row),
          column: Number(button.dataset.column),
          text: button.textContent,
        })),
      );
      const count = includeZero ? 16 : 15;
      assert.equal(values.length, count * count);
      assert.equal(new Set(values.map(({ row, column }) => `${row},${column}`)).size, count * count);
      for (const { row, column, text } of values) {
        assert.ok(row >= (includeZero ? 0 : 1) && row <= 15);
        assert.ok(column >= (includeZero ? 0 : 1) && column <= 15);
        assert.equal(text, (row * column).toString(base).toUpperCase());
      }
      const headings = await page.locator('thead th').allTextContents();
      assert.equal(headings.length, count + 1);
      assert.equal(headings.at(-1), base === 16 ? 'F' : '15');
    }
  }
});

test('selection and hover link the row, column, and both equations', async () => {
  await cell(10, 11).click();
  assert.equal(await page.locator('#equation').textContent(), 'A × B = 6E');
  assert.equal(await page.locator('#comparison').textContent(), '10進数：10 × 11 = 110');
  assert.equal(await page.locator('th.is-highlighted').count(), 2);
  assert.equal(await page.locator('td.is-crosshair').count(), 29);
  await cell(15, 15).hover();
  assert.equal(await page.locator('#equation').textContent(), 'F × F = E1');
  assert.equal(await cell(10, 11).getAttribute('aria-pressed'), 'true');
  await page.locator('h1').hover();
  assert.equal(await page.locator('#equation').textContent(), 'A × B = 6E');
});

test('keyboard navigation has a single tab stop and clamps at table boundaries', async () => {
  await cell(1, 1).focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  assert.equal(await cell(1, 1).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  assert.equal(await cell(2, 2).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('End');
  assert.equal(await cell(2, 15).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Control+End');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  assert.equal(await cell(15, 15).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Control+Home');
  assert.equal(await cell(1, 1).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.cell-button[tabindex="0"]').count(), 1);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'SUMMARY');
});

test('practice hides visual and accessible answers, reveals only one, and resets on movement', async () => {
  await page.locator('#practice-mode').check();
  assert.ok((await page.locator('.cell-button').allTextContents()).every((text) => text === '?'));
  assert.ok(
    (await page.locator('.cell-button').evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')))).every((text) =>
      text.endsWith('= ?'),
    ),
  );
  await cell(10, 11).click();
  assert.equal(await page.locator('#equation').textContent(), 'A × B = ?');
  await cell(15, 15).hover();
  assert.equal(await page.locator('#equation').textContent(), 'A × B = ?');
  await page.locator('#reveal-answer').click();
  assert.equal(await page.locator('#equation').textContent(), 'A × B = 6E');
  assert.equal((await page.locator('.cell-button').allTextContents()).filter((text) => text !== '?').length, 1);
  await cell(10, 11).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#equation').textContent(), 'A × C = ?');
  assert.equal(await cell(10, 11).textContent(), '?');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#equation').textContent(), 'A × C = 78');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#equation').textContent(), 'A × C = ?');
  await page.locator('#practice-mode').uncheck();
  assert.equal(await cell(15, 15).textContent(), 'E1');
  assert.equal(await page.locator('#reveal-answer').isVisible(), false);
});

test('removing zero moves a zero selection to a valid cell', async () => {
  await page.locator('#include-zero').check();
  await cell(0, 0).click();
  assert.equal(await page.locator('#equation').textContent(), '0 × 0 = 0');
  await page.locator('#practice-mode').check();
  await page.locator('#reveal-answer').click();
  await page.locator('#include-zero').uncheck();
  assert.equal(await page.locator('#equation').textContent(), '1 × 1 = ?');
  assert.equal(await page.locator('.cell-button[tabindex="0"]').count(), 1);
});

test('preferences survive reload without carrying over a revealed answer', async () => {
  await page.locator('.base-options label:has(input[value="10"])').click();
  await page.locator('#include-zero').check();
  await page.locator('#practice-mode').check();
  await page.locator('#reveal-answer').click();
  await page.reload();
  assert.equal(await page.locator('input[value="10"]').isChecked(), true);
  assert.equal(await page.locator('#include-zero').isChecked(), true);
  assert.equal(await page.locator('#practice-mode').isChecked(), true);
  assert.equal(await page.locator('.cell-button').count(), 256);
  assert.equal(await page.locator('#equation').textContent(), '1 × 1 = ?');
});

test('invalid or unavailable localStorage cannot break the table', async () => {
  for (const saved of ['{invalid', 'null', '[]', '{"base":2,"includeZero":"yes","practice":1}']) {
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: settingKey, value: saved });
    await page.reload();
    assert.equal(await page.locator('.cell-button').count(), 225);
    assert.equal(await cell(15, 15).textContent(), 'E1');
  }
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.reload();
  await page.locator('.base-options label:has(input[value="10"])').click();
  assert.equal(await cell(15, 15).textContent(), '225');
});

test('スマホではヘッダーを画面幅に広げ、パンくずと表にそれぞれの余白を保つ', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  const header = await page.locator('.page-header').boundingBox();
  assert.equal(header.x, 0);
  assert.equal(header.width, 390);
  assert.equal((await page.locator('.breadcrumbs').boundingBox()).x, 10);
  assert.equal((await page.locator('#table-app').boundingBox()).x, 12);
});

test('narrow layouts scroll the table, keep headers visible, and never overflow the page', async () => {
  for (const width of [320, 375, 390, 600, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator('#practice-mode').uncheck();
    await page.locator('.base-options label:has(input[value="10"])').click();
    await page.locator('#include-zero').check();
    await page.locator('#practice-mode').check();
    await cell(15, 15).focus();
    await page.keyboard.press('Control+End');
    const dimensions = await page.evaluate(() => {
      const scroll = document.getElementById('table-scroll');
      const bounds = scroll.getBoundingClientRect();
      const rowHead = document.querySelector('tbody th').getBoundingClientRect();
      const columnHead = document.querySelector('thead th:last-child').getBoundingClientRect();
      const target = document.querySelector('button[data-row="15"][data-column="15"]').getBoundingClientRect();
      return {
        pageWidth: document.documentElement.scrollWidth,
        viewport: window.innerWidth,
        scrollWidth: scroll.scrollWidth,
        clientWidth: scroll.clientWidth,
        headerLeft: rowHead.left,
        headerTop: columnHead.top,
        left: bounds.left,
        top: bounds.top,
        right: bounds.right,
        bottom: bounds.bottom,
        targetRight: target.right,
        targetBottom: target.bottom,
      };
    });
    assert.ok(dimensions.pageWidth <= dimensions.viewport, `page overflow at ${width}px`);
    if (width < 700) assert.ok(dimensions.scrollWidth > dimensions.clientWidth);
    assert.ok(Math.abs(dimensions.headerLeft - dimensions.left) <= 2);
    assert.ok(Math.abs(dimensions.headerTop - dimensions.top) <= 2);
    assert.ok(dimensions.targetRight <= dimensions.right + 1);
    assert.ok(dimensions.targetBottom <= dimensions.bottom + 1);
    await page.locator('#reveal-answer').click();
    assert.equal(await page.locator('#equation').textContent(), '15 × 15 = 225');
  }
});

test('works when opened directly without a server or internet', async () => {
  const requests = [];
  await context.route(/^https?:/, (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  // WebKit の setOffline(true) は file: の読み込みも止めるため、HTTP(S) の遮断だけで確認する。
  if (browser.browserType().name() !== 'webkit') await context.setOffline(true);
  await page.goto(pathToFileURL(join(root, 'index.html')).href);
  const logos = await page
    .locator('.profile-links .account img')
    .evaluateAll((images) => images.map((image) => (image.complete && image.naturalWidth > 0 ? image.currentSrc : null)));
  assert.deepEqual(
    logos,
    ['x.svg', 'bluesky.svg', 'github.svg'].map((name) => pathToFileURL(join(root, 'images', 'social', name)).href),
  );
  assert.equal(await cell(15, 15).textContent(), 'E1');
  await page.locator('#practice-mode').check();
  assert.equal(await cell(15, 15).textContent(), '?');
  assert.deepEqual(requests, []);
});

test('print layout includes the entire table without an inner scroll area', async () => {
  await page.locator('.base-options label:has(input[value="10"])').click();
  await page.locator('#include-zero').check();
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('.subtitle').textContent(), '10進数の掛け算表');
  assert.match(await page.locator('.intro').textContent(), /0〜15の掛け算/);
  const dimensions = await page.locator('#table-scroll').evaluate((element) => ({
    height: element.clientHeight,
    content: element.scrollHeight,
    width: element.clientWidth,
    contentWidth: element.scrollWidth,
  }));
  assert.equal(dimensions.height, dimensions.content);
  assert.equal(dimensions.width, dimensions.contentWidth);
  assert.equal(await page.locator('.toolbar').isVisible(), false);
});

test('scrolling to a keyboard selection keeps its equation until the pointer moves', async () => {
  await page.setViewportSize({ width: 390, height: 750 });
  await cell(3, 3).hover();
  await cell(1, 1).focus();
  await page.keyboard.press('Control+End');
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator('#equation').textContent(), 'F × F = E1');
  await cell(14, 14).hover();
  assert.equal(await page.locator('#equation').textContent(), 'E × E = C4');
});

test('form restoration after pageshow updates the whole practice table', async () => {
  await page.evaluate(() => {
    window.dispatchEvent(new Event('pageshow'));
    document.querySelector('input[value="10"]').checked = true;
    document.querySelector('#practice-mode').checked = true;
    document.querySelector('#include-zero').checked = true;
  });
  await page.waitForFunction(() => document.querySelector('.cell-button')?.textContent === '?');
  assert.equal(await page.locator('.cell-button').count(), 256);
  assert.equal(await page.locator('#equation-label').textContent(), '10進数 · 暗記モード');
  assert.equal(await cell(15, 15).textContent(), '?');
});

test('pressing the same cell again toggles the answer, selecting a new one does not', async () => {
  await page.locator('#practice-mode').check();
  await cell(3, 7).click();
  assert.equal(await cell(3, 7).textContent(), '?');
  await cell(3, 7).click();
  assert.equal(await cell(3, 7).textContent(), '15');
  await cell(3, 7).click();
  assert.equal(await cell(3, 7).textContent(), '?');
  await cell(4, 7).click();
  assert.equal(await cell(4, 7).textContent(), '?');
});

test('revealing an answer keeps the button and the next tap on the same cell', async () => {
  await page.locator('#practice-mode').check();
  const positions = () =>
    page.evaluate(() =>
      ['#reveal-answer', '#table-scroll'].map((id) => {
        const box = document.querySelector(id).getBoundingClientRect();
        return [box.left, box.top];
      }),
    );
  for (const width of [320, 390, 450, 600]) {
    await page.setViewportSize({ width, height: 844 });
    const before = await positions();
    const box = await cell(1, 1).boundingBox();
    const tap = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await tap();
    assert.equal(await cell(1, 1).textContent(), '1');
    assert.deepEqual(await positions(), before, `layout shift at ${width}px`);
    await tap();
    assert.equal(await cell(1, 1).textContent(), '?');
  }
});

test('a keyboard focus ring scrolls behind the sticky row header', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await cell(1, 1).focus();
  await page.keyboard.press('ArrowRight');
  const header = await cell(1, 2).evaluate((button) => {
    const scroller = document.getElementById('table-scroll');
    const row = button.closest('tr').querySelector('th');
    scroller.scrollLeft = button.getBoundingClientRect().left - row.getBoundingClientRect().left;
    const bounds = row.getBoundingClientRect();
    return document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2) === row;
  });
  assert.ok(header);
});

test('toggling zero keeps a selected cell in place inside the scroller', async () => {
  await page.setViewportSize({ width: 390, height: 640 });
  await cell(1, 1).focus();
  await page.keyboard.press('Control+End');
  const position = () =>
    cell(15, 15).evaluate((button) => {
      const view = document.getElementById('table-scroll').getBoundingClientRect();
      const box = button.getBoundingClientRect();
      return [box.right - view.left, box.bottom - view.top];
    });
  const before = await position();
  for (const checked of [true, false]) {
    await page.locator('#include-zero').setChecked(checked);
    const [x, y] = await position();
    assert.ok(Math.abs(x - before[0]) <= 1 && Math.abs(y - before[1]) <= 1);
  }
});

test('scrolling updates the hovered equation until the keyboard takes over', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await cell(2, 2).hover();
  const scroll = (left) =>
    page.locator('#table-scroll').evaluate(async (view, value) => {
      view.scrollLeft = value;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, left);
  await scroll(76);
  assert.equal(await page.locator('#equation').textContent(), '2 × 4 = 8');
  await cell(2, 4).focus();
  await page.keyboard.press('ArrowRight');
  await scroll(0);
  assert.equal(await page.locator('#equation').textContent(), '2 × 5 = A');
  await cell(2, 3).hover();
  assert.equal(await page.locator('#equation').textContent(), '2 × 3 = 6');
});

test('作者の隠し芸を閉じても暗記モードの選択と答えを保つ', async () => {
  await page.locator('#practice-mode').check();
  await cell(15, 15).click();
  await page.locator('#reveal-answer').click();
  const before = await page.locator('#equation').textContent();
  const icon = page.locator('.profile-icon');
  const stage = page.locator('#author-animation');
  await icon.focus();
  await page.keyboard.press('Enter');
  await stage.waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await stage.waitFor({ state: 'hidden' });
  assert.ok(await icon.evaluate((button) => document.activeElement === button));
  await icon.click();
  await stage.locator('button').click();
  await stage.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#equation').textContent(), before);
  assert.ok(await page.locator('#practice-mode').isChecked());
  assert.equal(await cell(15, 15).textContent(), 'E1');
  assert.equal(await cell(14, 15).textContent(), '?');
});

test('Fの段を閉じても10進数表示と選択を保つ', async () => {
  await page.locator('.base-options label:has(input[value="10"])').click();
  await cell(12, 15).click();
  const before = await page.locator('#equation').textContent();
  const logo = page.locator('.header-icon');
  const stage = page.locator('#author-animation');
  await logo.focus();
  await page.keyboard.press('Enter');
  await stage.waitFor({ state: 'visible' });
  assert.match(await stage.getAttribute('aria-label'), /1×F＝0F.*F×F＝E1/);
  await page.keyboard.press('Escape');
  await stage.waitFor({ state: 'hidden' });
  assert.ok(await logo.evaluate((button) => document.activeElement === button));
  assert.equal(await page.locator('#equation').textContent(), before);
  assert.equal(await cell(12, 15).textContent(), '180');
  await page.locator('.profile-icon').click();
  await stage.waitFor({ state: 'visible' });
  assert.match(await stage.getAttribute('aria-label'), /F1B8/);
  await stage.locator('button').click();
});
