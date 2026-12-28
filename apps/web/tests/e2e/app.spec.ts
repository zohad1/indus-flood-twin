import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const gauge = (page: Page) => page.getByRole('slider', { name: 'River above normal, in metres' });
const report = (page: Page) => page.getByText('The river stands');
const people = async (page: Page) =>
  Number(
    ((await report(page).textContent()) ?? '')
      .match(/About ([\d,]+) people/)?.[1]
      ?.replace(/,/g, ''),
  );

/** Opens a district and lets the whole flood run. */
async function flood(page: Page, id: string, rise: number) {
  await page.goto(`/#en/${id}`);
  await gauge(page).fill(String(rise));
  await expect(page.locator('output')).toHaveText('48 h');
}

test('goes from the rivers to a flooded district and back', async ({ page }) => {
  await page.goto('/#en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Raise the river');
  const list = page.getByRole('navigation', { name: 'Districts' });
  await expect(list.getByRole('link')).toHaveCount(10);
  await list.getByRole('link', { name: 'Hafizabad' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hafizabad');
  await expect(page.getByText('Raise the river on the gauge')).toBeVisible();
  await gauge(page).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp');
  await expect(report(page)).toContainText('2 m above normal. After 48 hours');
  expect(await people(page)).toBeGreaterThan(10_000);
  await page.getByRole('link', { name: 'All rivers' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Raise the river');
});

test('a higher river floods more people, and a normal river nobody', async ({ page }) => {
  await flood(page, 'narowal', 2);
  const low = await people(page);
  await gauge(page).fill('4');
  await expect(report(page)).toContainText('4 m above normal. After 48 hours');
  expect(await people(page)).toBeGreaterThan(low * 1.5);
  await gauge(page).fill('0');
  await expect(page.getByText('Raise the river on the gauge')).toBeVisible();
});

test('time can go back', async ({ page }) => {
  await flood(page, 'hafizabad', 3);
  const end = await people(page);
  await page.getByRole('slider', { name: 'Time' }).fill('3');
  await expect(page.locator('output')).toHaveText('3 h');
  expect(await people(page)).toBeLessThan(end);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('output')).toHaveText('48 h');
});

test('draws an embankment that helps some and harms others', async ({ page }) => {
  await flood(page, 'hafizabad', 3);
  await page.getByRole('button', { name: 'Build an embankment' }).click();
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('There is no model');
  const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const;
  await page.mouse.move(...at(0.3, 0.5));
  await page.mouse.down();
  await page.mouse.move(...at(0.55, 0.4), { steps: 8 });
  await page.mouse.move(...at(0.8, 0.28), { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText('Your embankment keeps')).toBeVisible();
  await expect(page.locator('output')).toHaveText('48 h');
  await page.getByRole('button', { name: 'Remove the last one' }).click();
  await expect(page.getByText('Your embankment keeps')).toHaveCount(0);
});

test('a ring keeps a town dry, without a mouse', async ({ page }) => {
  await flood(page, 'hafizabad', 3);
  const wet = page
    .getByRole('listitem')
    .filter({ hasText: /The water came after/ })
    .first();
  const name = (await wet.locator('strong').textContent()) ?? '';
  await page.getByRole('button', { name: `Build a ring: ${name}`, exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Your embankment keeps')).toBeVisible();
  await expect(page.locator('output')).toHaveText('48 h');
  const town = page.getByRole('listitem').filter({ hasText: name }).first();
  await expect(town).toContainText('dry');
});

test('says how deep the water is at a point', async ({ page }) => {
  await flood(page, 'hafizabad', 3);
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('There is no model');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(page.getByText(/^Here: /)).toBeVisible();
});

test('is honest about how well it works', async ({ page }) => {
  await page.goto('/#en/sialkot');
  await expect(page.getByText('The model comes closest to the flood of 2025')).toBeVisible();
  await page.getByLabel('Show the real flood (2025)').check();
  await page.getByRole('button', { name: /^Set the river to/ }).click();
  await expect(report(page)).toContainText('3 m above normal');
  await expect(page.getByText('This is a model for learning, not a warning.')).toBeVisible();
  await page.goto('/#en/larkana');
  await expect(page.getByText('heavy rain also fell on the land itself')).toBeVisible();
});

test('speaks Urdu, and keeps the district', async ({ page }) => {
  await page.goto('/#en/multan');
  await page.getByRole('button', { name: 'اردو' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ملتان');
  await expect(page).toHaveURL(/#ur\/multan$/);
});

test('recovers from a failed download and an unknown address', async ({ page }) => {
  await page.route('**/kasur.twin', (route) => route.abort());
  await page.goto('/#en/kasur');
  await expect(page.getByText('The model could not be loaded.')).toBeVisible();
  await page.unroute('**/kasur.twin');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kasur');
  await page.goto('/#en/atlantis');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Raise the river');
});

test('still answers when the model cannot be drawn', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await flood(page, 'pakpattan', 3);
  await expect(page.getByText('This browser cannot draw the model.')).toBeVisible();
  await expect(report(page)).toContainText('After 48 hours');
});

for (const language of ['en', 'ur']) {
  test(`has no accessibility problems (${language})`, async ({ page }) => {
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      const wider = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(wider).toBeLessThanOrEqual(0);
    };
    await page.goto(`/#${language}`);
    await expect(page.locator('nav a')).toHaveCount(10);
    await check();
    await page.goto(`/#${language}/chiniot`);
    await page.locator('input[aria-orientation]').fill('3');
    await expect(page.locator('output')).toContainText('48');
    await page.locator('main li button').first().click();
    await check();
  });
}
