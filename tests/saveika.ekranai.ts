/* Sąveika telefono dydžiu ir vaizdas be JavaScript */
import { expect, test } from '@playwright/test';

const TELEFONAS = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

test.describe('telefonas', () => {
  test.use(TELEFONAS);

  test('pirmame ekrane – data ir du svarbiausi faktai', async ({ page }) => {
    // Svarbaus pranešimo juosta būna retai, todėl tikrinama be jos
    await page.goto('/');
    await page.addStyleTag({ content: '.alert { display: none !important; }' });
    await expect(page.locator('[data-siandien]')).toHaveText('Pirmadienis, liepos 27 d.');
    for (const z of ['[data-siandien]', '[data-isvezimas]', '[data-vanduo]']) {
      const r = await page.locator(z).boundingBox();
      expect(r && r.y + r.height, z).toBeLessThanOrEqual(844);
    }
  });

  test('meniu atidaromas, uždaromas mygtuku, „Esc“ ir pasirinkus punktą', async ({ page }) => {
    await page.goto('/kontaktai/');
    const mygtukas = page.locator('.nav-toggle');
    const punktas = page.locator('#meniu').getByRole('link', { name: 'Kontaktai' });
    await expect(punktas).toBeHidden();
    await expect(mygtukas).toHaveAttribute('aria-expanded', 'false');
    await expect(mygtukas).toHaveAccessibleName('Meniu');
    await mygtukas.tap();
    await expect(punktas).toBeVisible();
    await expect(mygtukas).toHaveAttribute('aria-expanded', 'true');
    await expect(mygtukas).toHaveAccessibleName('Uždaryti');
    await mygtukas.tap();
    await expect(punktas).toBeHidden();
    await expect(mygtukas).toHaveAccessibleName('Meniu');
    await mygtukas.tap();
    await page.keyboard.press('Escape');
    await expect(punktas).toBeHidden();
    await expect(mygtukas).toBeFocused();
    await mygtukas.tap();
    await page.locator('#meniu').getByRole('link', { name: 'Galerija' }).tap();
    await expect(page).toHaveURL(/\/galerija\/$/);
    await expect(page.locator('#meniu')).toHaveAttribute('data-open', 'false');
  });

  test('sąskaitos numeris nukopijuojamas be tarpų', async ({ page, context, browserName }) => {
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript(() => {
      const w = window as unknown as { nukopijuota: string };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { w.nukopijuota = t; } } });
    });
    await page.goto('/kontaktai/');
    const b = page.getByRole('button', { name: 'Kopijuoti sąskaitos numerį' });
    await b.tap();
    await expect(page.getByRole('button', { name: 'Nukopijuota' })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { nukopijuota: string }).nukopijuota)).toBe('LT000000000000000000');
    await expect(b).toBeVisible({ timeout: 4000 });
  });

  test('dokumentų paieška nepaiso lietuviškų raidžių', async ({ page }) => {
    await page.goto('/dokumentai/');
    const laukas = page.getByLabel('Ieškoti dokumento');
    await laukas.fill('istatai');
    await expect(page.locator('.doc:visible')).toHaveCount(1);
    await expect(page.locator('.doc:visible')).toContainText('Bandomieji įstatai');
    await laukas.fill('tokio tikrai nera');
    await expect(page.locator('.doc:visible')).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText('Tokio dokumento neradome');
    await laukas.fill('');
    await expect(page.locator('.doc:visible')).toHaveCount(4);
  });

  test('nuotraukų peržiūra: braukimas, mygtukai, klaviatūra, uždarymas', async ({ page }) => {
    await page.goto('/galerija/2026-07-20-bandomasis/');
    await page.locator('[data-nuotrauka]').first().tap();
    const langas = page.getByRole('dialog');
    const skaitiklis = page.locator('[data-skaitiklis]');
    await expect(langas).toBeVisible();
    await expect(skaitiklis).toHaveText('1 iš 5');
    const braukti = (is: number, iki: number) => page.locator('.lightbox__fig').evaluate((e, [a, b]) => {
      // „WebKit“ neleidžia kurti Touch objektų, todėl siunčiamas paprastas įvykis su tais pačiais laukais
      const ivykis = (tipas: string, x: number, pabaiga: boolean): void => {
        const t = { clientX: x, clientY: 400, identifier: 1, target: e };
        e.dispatchEvent(Object.assign(new Event(tipas, { bubbles: true }), { touches: pabaiga ? [] : [t], changedTouches: [t] }));
      };
      ivykis('touchstart', a as number, false);
      ivykis('touchend', b as number, true);
    }, [is, iki]);
    await braukti(300, 80);
    await expect(skaitiklis).toHaveText('2 iš 5');
    await braukti(80, 300);
    await braukti(80, 300);
    await expect(skaitiklis).toHaveText('5 iš 5');
    await page.getByRole('button', { name: 'Kita nuotrauka' }).tap();
    await expect(skaitiklis).toHaveText('1 iš 5');
    await page.keyboard.press('ArrowRight');
    await expect(skaitiklis).toHaveText('2 iš 5');
    await expect(page.locator('[data-didele]')).toHaveJSProperty('complete', true);
    expect(await page.locator('[data-didele]').evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(300);
    for (const b of await langas.getByRole('button').all()) expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await page.getByRole('button', { name: 'Uždaryti' }).tap();
    await expect(langas).toBeHidden();
    await expect(page.locator('[data-nuotrauka]').nth(1)).toBeFocused();
    await page.locator('[data-nuotrauka]').first().tap();
    await page.keyboard.press('Escape');
    await expect(langas).toBeHidden();
  });

  test('„Facebook“ įkeliamas tik paspaudus', async ({ page }) => {
    const uzklausos: string[] = [];
    await page.route(/facebook\.com/, (r) => { uzklausos.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: '<p>Įskiepis</p>' }); });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Atidaryti „Facebook“ puslapį' })).toBeVisible();
    expect(uzklausos).toEqual([]);
    await page.getByRole('button', { name: 'Rodyti naujausius įrašus čia' }).tap();
    await expect(page.locator('.fb__frame')).toBeVisible();
    await expect.poll(() => uzklausos.length).toBe(1);
    expect(new URL(uzklausos[0] ?? '').searchParams.get('href')).toBe('https://www.facebook.com/pavyzdys');
    await expect(page.getByRole('link', { name: 'Atidaryti „Facebook“ puslapį' })).toBeVisible();
  });

  test('tekstą padidinus iki 200 % puslapis neslenka į šoną', async ({ page }) => {
    for (const p of ['/', '/tvarkarasciai/', '/kontaktai/', '/dalis/kontaktai/', '/visi/kontaktai/', '/dokumentai/', '/naujienos/2026-07-25-visi-laukai/']) {
      await page.goto(p);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), p).toBe(0);
    }
  });

  test('telefonas, el. paštas ir adresas – vienu bakstelėjimu', async ({ page }) => {
    await page.goto('/kontaktai/');
    await expect(page.locator('a.person__tel').first()).toHaveAttribute('href', 'tel:+37060000001');
    await expect(page.locator('a.person__tel').first()).toHaveText('+370 600 00001');
    await expect(page.locator('main a[href^="mailto:"]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Rodyti žemėlapyje' })).toHaveAttribute('href', /^https:\/\//);
  });
});

for (const width of [320, 390, 820]) {
  test(`meniu mygtukui pakeitus užrašą antraštė nešokinėja: ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const vietos = (): Promise<number[][]> => page.evaluate(() => ['.nav-toggle', '.brand'].map((z) => {
      const r = document.querySelector(z)!.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    }));
    // „WebKit“ šriftus pritaiko kiek vėliau, nei praneša
    await expect.poll(async () => { const a = await vietos(); await page.waitForTimeout(100); return JSON.stringify(a) === JSON.stringify(await vietos()); }).toBe(true);
    const pries = await vietos();
    // Mygtukas – šalia logotipo, ne po juo
    expect(pries[0]![1]).toBeLessThan(pries[1]![1]! + pries[1]![3]!);
    for (const uzrasas of ['Uždaryti', 'Meniu']) {
      await page.locator('.nav-toggle').click();
      await expect(page.locator('.nav-toggle')).toHaveAccessibleName(uzrasas);
      expect(await vietos()).toEqual(pries);
    }
  });
}

test('meniu: „Pradžia“ aktyvi tik pradžios puslapyje, nuo 993 px visi punktai – vienoje eilutėje šalia logotipo', async ({ page }) => {
  await page.setViewportSize({ width: 993, height: 768 });
  for (const [p, aktyvus] of [
    ['/', 'Pradžia'], ['/naujienos/', 'Naujienos'], ['/naujienos/2026-07-25-visi-laukai/', 'Naujienos'], ['/tvarkarasciai/', 'Tvarkaraščiai'], ['/kontaktai/', 'Kontaktai'], ['/privatumas/', ''],
  ] as const) {
    await page.goto(p);
    await expect(page.locator('#meniu [aria-current]'), p).toHaveText(aktyvus ? [aktyvus] : []);
  }
  await page.goto('/');
  await expect(page.locator('#meniu a')).toHaveText(['Pradžia', 'Naujienos', 'Renginiai', 'Tvarkaraščiai', 'Galerija', 'Dokumentai', 'Kontaktai']);
  await expect(page.locator('#meniu a').first()).toHaveAttribute('href', '/');
  // Kompiuteryje dalį pločio užima slinkties juosta, kurios bandomoji naršyklė nerodo
  await page.addStyleTag({ content: 'body { margin-right: 17px; }' });
  await page.evaluate(() => document.fonts.ready);
  const [logotipas, ...punktai] = await page.locator('.brand, #meniu a').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
  expect(new Set(punktai.map((r) => Math.round(r.top))).size).toBe(1);
  expect(punktai[0]!.left).toBeGreaterThan(logotipas!.right + 20);
  expect(punktai[0]!.top).toBeLessThan(logotipas!.bottom);
});

test('kontaktų kortelės: greta – telefonai viename aukštyje, telefone – be tuščios vietos', async ({ page }) => {
  // Bandomajame turinyje vardą turi tik pirmas asmuo
  const matmenys = (): Promise<{ virsus: number; nuoPareigu: number }[]> => page.locator('.person').evaluateAll((l) => l.map((k) => {
    const tel = k.querySelector('.person__tel')!.getBoundingClientRect();
    return { virsus: Math.round(tel.top), nuoPareigu: tel.top - k.querySelector('.person__role')!.getBoundingClientRect().bottom };
  }));
  for (const width of [820, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/kontaktai/');
    await page.evaluate(() => document.fonts.ready);
    const m = await matmenys();
    expect(m).toHaveLength(3);
    expect(new Set(m.map((x) => x.virsus)).size, `${width} px`).toBe(1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const m = await matmenys();
  for (const x of m.slice(1)) expect(x.nuoPareigu).toBeLessThan(15);
});

test('pradžios puslapis: naujienų antraštės mažesnės už skyriaus, albumas su pavadinimu, „Facebook“ mygtukai kontūriniai', async ({ page }) => {
  await page.goto('/');
  const dydis = (zyme: string): Promise<number[]> => page.locator(zyme).evaluateAll((l) => l.map((e) => parseFloat(getComputedStyle(e).fontSize)));
  const [skyriaus = 0] = await dydis('.section__title');
  const naujienu = await dydis('.news-item__title');
  expect(new Set(naujienu).size).toBe(1);
  expect(naujienu[0]).toBeLessThan(skyriaus);
  const albumas = page.locator('.section', { has: page.getByRole('heading', { name: 'Galerija' }) });
  await expect(albumas.getByRole('heading', { level: 3 }).getByRole('link', { name: 'Bandomasis albumas' })).toHaveAttribute('href', '/galerija/2026-07-20-bandomasis/');
  await expect(albumas.locator('.album__meta')).toHaveText('2026 m. liepa');
  await expect(albumas.locator('figcaption')).toHaveCount(0);
  await expect(albumas.locator('img').first()).toHaveAttribute('alt', 'Gulsčia nuotrauka');
  await expect(page.locator('.fb .btn')).toHaveCount(2);
  await expect(page.locator('.fb .btn:not(.btn--ghost)')).toHaveCount(0);
});

test.describe('be JavaScript', () => {
  test.use({ ...TELEFONAS, javaScriptEnabled: false });
  // Savaitės lentos be JavaScript nėra – jos vietą ir žymėjimus tikrina diena.ekranai.ts
  test('meniu išskleistas, neveikiantys valdikliai paslėpti, turinys matomas', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#meniu').getByRole('link', { name: 'Kontaktai' })).toBeVisible();
    await expect(page.locator('.nav-toggle')).toBeHidden();
    await expect(page.locator('.day')).toHaveCount(0);
    await expect(page.locator('.js-only:visible')).toHaveCount(0);
    await page.goto('/dokumentai/');
    await expect(page.getByLabel('Ieškoti dokumento')).toBeHidden();
    await expect(page.locator('.doc:visible')).toHaveCount(4);
  });
});

test('metai poraštėje – lankytojo, o ne kūrimo dienos', async ({ page, browser, baseURL }) => {
  await page.route(/\/kontaktai\/$/, async (r) => {
    const a = await r.fetch();
    await r.fulfill({ response: a, body: (await a.text()).replace(/ data-fiksuota(="")?/, '') });
  });
  await page.clock.setFixedTime(new Date('2026-12-31T22:30:00Z')); // Lietuvoje – jau sausio 1-oji
  await page.goto('/kontaktai/');
  await expect(page.locator('.site-footer__base')).toContainText('© 2027 Sodininkų bendrija „Šernai“');
  const be = await (await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? '' })).newPage();
  await be.goto('/kontaktai/');
  await expect(be.locator('.site-footer__base')).toContainText('© 2026 Sodininkų bendrija „Šernai“');
  await be.context().close();
});

test('pasikeitus datai naršyklė patikslina puslapį', async ({ page }) => {
  // Kūrimo diena – 2026-07-27, o lankytojas atsiverčia 2026-08-02 (laikrodis – kitoje laiko juostoje)
  await page.route(/\/(?:|tvarkarasciai\/|renginiai\/)$/, async (r) => {
    const a = await r.fetch();
    await r.fulfill({ response: a, body: (await a.text()).replace(/ data-fiksuota(="")?/, '') });
  });
  await page.clock.setFixedTime(new Date('2026-08-01T21:30:00Z'));
  await page.goto('/');
  await expect(page.locator('[data-siandien]')).toHaveText('Sekmadienis, rugpjūčio 2 d.');
  await expect(page.locator('.day.is-today .day__num')).toHaveText('2');
  await expect(page.locator('.day__num')).toHaveText(['2', '3', '4', '5', '6', '7', '8']);
  await expect(page.locator('[data-vanduo]')).toHaveText('10–12 val.');
  await expect(page.locator('[data-artimiausi] .event:visible').first()).toContainText('Bandomasis renginys be laiko');
  await page.goto('/renginiai/');
  await expect(page.locator('[data-ivyke] .event').first()).toContainText('Bandomoji talka');
  await page.goto('/tvarkarasciai/');
  await expect(page.locator('[data-atliekos] tr.is-now th')).toHaveText('Rugpjūtis');
  await expect(page.locator('[data-vanduo-lentele] tr.is-now th')).toHaveText('Sekmadienis');
});

test('logotipo nuorodos vardas prasideda matomu tekstu', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.brand')).toHaveAccessibleName(/^Sodininkų bendrija Šernai\s?– pagrindinis puslapis$/);
  await expect(page.locator('.brand')).not.toHaveAttribute('aria-label');
});
