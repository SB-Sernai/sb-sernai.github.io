/* Kontaktų puslapis trimis būsenomis: nuotraukų neturi niekas, dalis arba visi žmonės (tests/serveris.mjs) */
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import sharp from 'sharp';
import YAML from 'yaml';
import { apsimesti, atidarytiVietineSaugykla, busena, vietiniaiFailai } from './cms.ts';

const NERA = '/kontaktai/';
const DALIS = '/dalis/kontaktai/';
const VISI = '/visi/kontaktai/';

async function atidaryti(page: Page, adresas: string, width: number, height = 900): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(adresas, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

interface Vieta { left: number; top: number; right: number; bottom: number; width: number; height: number }
type Dalys = { kortele: Vieta } & Record<'portretas' | 'pareigos' | 'vardas' | 'telefonas' | 'pastaba', Vieta | null>;
const korteles = (page: Page): Promise<Dalys[]> => page.locator('.person').evaluateAll((l) => l.map((k) => {
  const r = (z: string) => { const e = k.querySelector(z); return e?.checkVisibility() ? e.getBoundingClientRect().toJSON() : null; };
  return { kortele: k.getBoundingClientRect().toJSON(), portretas: r('.portrait'), pareigos: r('.person__role'), vardas: r('.person__name'), telefonas: r('.tel'), pastaba: r('.person__note') } as Dalys;
}));

/** Žodžiai, perlaužti per dvi eilutes. */
const lauzyti = (page: Page): Promise<string[]> => page.locator('.person__name, .person__role, .member__name, .member__role').evaluateAll((l) => l.flatMap((e) => {
  const t = e.firstChild as Text;
  return [...t.data.matchAll(/[^\s-]+/g)].filter((z) => {
    const sritis = document.createRange();
    sritis.setStart(t, z.index);
    sritis.setEnd(t, z.index + z[0].length);
    return new Set([...sritis.getClientRects()].map((r) => Math.round(r.top))).size > 1;
  }).map((z) => z[0]);
}));

test('be nuotraukų – nei portretų, nei jų vietos', async ({ page }) => {
  await atidaryti(page, NERA, 1280);
  await expect(page.locator('.portrait, .people--portraits, .person__who, .board, .member')).toHaveCount(0);
  await expect(page.locator('.people > .person > p:first-child')).toHaveCount(3);
  await expect(page.locator('ul.notes li')).toHaveText(['Vardenis Pavardenis (pirmininkas)', 'Vardenė Pavardenienė', 'Ilgavardė Ilgapavardaitytė']);
});

for (const adresas of [NERA, DALIS, VISI]) {
  for (const width of [769, 820, 1280]) {
    test(`kortelės greta, ${adresas}, ${width} px: portretai, pareigos, vardai ir telefonai – viename aukštyje`, async ({ page }) => {
      await atidaryti(page, adresas, width);
      const k = await korteles(page);
      expect(k).toHaveLength(3);
      for (const dalis of ['kortele', 'portretas', 'pareigos', 'vardas', 'telefonas'] as const) {
        expect(new Set(k.flatMap((x) => (x[dalis] ? [Math.round(x[dalis].top)] : []))).size, dalis).toBe(dalis === 'portretas' && adresas === NERA ? 0 : 1);
      }
      if (adresas === NERA) return;
      for (const { portretas: p, kortele, pareigos } of k) {
        expect([p?.width, p?.height]).toEqual([96, 120]);
        expect(Math.abs(p!.left - pareigos!.left)).toBeLessThan(1);
        expect(p!.bottom).toBeLessThanOrEqual(pareigos!.top);
        expect(p!.right).toBeLessThan(kortele.right);
      }
    });
  }

  for (const width of [320, 360, 390]) {
    test(`telefone, ${adresas}, ${width} px: portretas kairėje, niekas neišlenda, žodžiai nelaužomi`, async ({ page }) => {
      await atidaryti(page, adresas, width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      expect(await lauzyti(page)).toEqual([]);
      if (adresas === NERA) return;
      const su = await korteles(page);
      for (const { kortele, portretas: p, pareigos, vardas, telefonas, pastaba } of su) {
        expect([p?.width, p?.height]).toEqual([72, 90]);
        for (const x of [pareigos, vardas]) {
          if (!x) continue;
          expect(x.left).toBeGreaterThan(p!.right);
          expect(x.right).toBeLessThanOrEqual(kortele.right);
        }
        for (const x of [telefonas, pastaba]) if (x) expect([x.top >= p!.bottom - 1, Math.abs(x.left - p!.left) < 1]).toEqual([true, true]);
      }
      // Kiek kortelę pailgina nuotrauka: ta pati kortelė be jos. Neturinti vardo – trumpesnė už patį portretą, jos nelyginame
      await page.evaluate(() => {
        for (const e of document.querySelectorAll('.person .portrait')) e.remove();
        for (const e of document.querySelectorAll('.person__who')) e.replaceWith(...e.children);
        document.querySelector('.people')!.classList.remove('people--portraits');
      });
      const be = await korteles(page);
      for (const [i, x] of su.entries()) if (x.vardas) expect(x.kortele.height - be[i]!.kortele.height, `kortelė ${i + 1}`).toBeLessThanOrEqual(42);
    });
  }
}

for (const [width, stulpeliu] of [[320, 1], [390, 1], [768, 1], [769, 2], [820, 2], [992, 2], [993, 3], [1280, 3]] as const) {
  test(`valdybos tinklelis: ${width} px – stulpelių ${stulpeliu}`, async ({ page }) => {
    for (const adresas of [DALIS, VISI]) {
      await atidaryti(page, adresas, width);
      const nariai = await page.locator('ul.board > li.member').evaluateAll((l) => l.map((e) => {
        const r = (z: string) => e.querySelector(z)?.getBoundingClientRect().toJSON() as Vieta | undefined;
        return { p: r('.portrait')!, vardas: r('.member__name')!, pareigos: r('.member__role'), left: Math.round(e.getBoundingClientRect().left), linijos: getComputedStyle(e).borderWidth };
      }));
      expect(nariai).toHaveLength(5);
      expect(new Set(nariai.map((n) => n.left)).size).toBe(stulpeliu);
      for (const { p, vardas, pareigos, linijos } of nariai) {
        expect([p.width, p.height, linijos]).toEqual([72, 90, '1px 0px 0px']);
        expect(vardas.left).toBeGreaterThan(p.right);
        // Vardas (su pareigomis arba be jų) – portreto aukščio viduryje
        expect(Math.abs((vardas.top + (pareigos ?? vardas).bottom) / 2 - (p.top + p.bottom) / 2)).toBeLessThan(1.5);
        if (pareigos) expect(pareigos.top).toBeGreaterThanOrEqual(vardas.bottom - 1);
      }
      expect(await lauzyti(page)).toEqual([]);
    }
  });
}

test('nuotraukos: tuščias alt, nurodyti matmenys, ekranui parenkamas pakankamas dydis', async ({ browser, baseURL }) => {
  for (const [width, tankis, plotis] of [[390, 2, 192], [390, 3, 288], [1280, 1, 192], [1280, 2, 192], [1280, 3, 288]] as const) {
    const page = await (await browser.newContext({ baseURL: baseURL ?? '', viewport: { width, height: 900 }, deviceScaleFactor: tankis })).newPage();
    await page.goto(VISI, { waitUntil: 'networkidle' });
    const img = await page.locator('.person .portrait img').evaluateAll((l) => (l as HTMLImageElement[]).map((e) => ({ alt: e.getAttribute('alt'), w: e.getAttribute('width'), h: e.getAttribute('height'), dydis: Number(/-(\d+)\.webp$/.exec(e.currentSrc)?.[1]) })));
    expect(img, `${width} px, ${tankis}×`).toEqual(Array(3).fill({ alt: '', w: '96', h: '120', dydis: plotis }));
    await page.context().close();
  }
});

test('ekrano skaitytuvui portretai ir inicialai – ne turinys', async ({ page }) => {
  await atidaryti(page, DALIS, 1280);
  const main = page.locator('main');
  await expect(main.getByRole('img')).toHaveCount(0);
  await expect(page.locator('.portrait--initials')).toHaveText(['OV', 'S', 'VP', 'ŠŽ', 'II']);
  for (const e of await page.locator('.portrait--initials').all()) await expect(e).toHaveAttribute('aria-hidden', 'true');
});

for (const width of [390, 820, 1280]) {
  test(`įsikeliant nuotraukoms puslapis nešokinėja: ${width} px`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '„WebKit“ poslinkių nematuoja');
    // Nuotraukos vėluoja – poslinkis, jei toks būtų, tikrai užfiksuojamas
    await page.route('**/portretai/*.webp', async (r) => { await new Promise((t) => setTimeout(t, 400)); await r.continue(); });
    await page.addInitScript(() => {
      const w = window as unknown as { cls: number };
      w.cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) w.cls += (e as unknown as { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
    });
    for (const adresas of [NERA, DALIS, VISI]) {
      await atidaryti(page, adresas, width);
      await page.waitForTimeout(200);
      expect(await page.evaluate(() => (window as unknown as { cls: number }).cls), adresas).toBe(0);
    }
  });
}

test('spaudinyje portretų nėra: jis toks pat kaip be nuotraukų', async ({ page }) => {
  // A4 lapo plotis be paraščių – apie 680 px
  await page.emulateMedia({ media: 'print' });
  const vietos = (): Promise<string[]> => page.locator('main :is(h2, .person, .person p, .person__tel, .member, .notes li, .facts)').evaluateAll((l) => l
    .filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((x) => x.toFixed(1)).join(' '); }));
  for (const width of [680, 1000]) {
    for (const adresas of [DALIS, VISI]) {
      await atidaryti(page, adresas, width);
      await expect(page.locator('.portrait:visible')).toHaveCount(0);
      expect(await page.locator('.board').evaluate((e: HTMLElement) => e.innerText)).toContain('Vardenis Pavardenis');
      const su = await vietos();
      await page.evaluate(() => {
        for (const e of document.querySelectorAll('.portrait')) e.remove();
        for (const e of document.querySelectorAll('.person__who')) e.replaceWith(...e.children);
        document.querySelector('.people')!.classList.remove('people--portraits');
        const nariai = [...document.querySelectorAll('.member')].map((n) => {
          const [vardas, pareigos] = ['.member__name', '.member__role'].map((z) => n.querySelector(z)?.textContent);
          return Object.assign(document.createElement('li'), { textContent: pareigos ? `${vardas} (${pareigos})` : vardas });
        });
        const ul = Object.assign(document.createElement('ul'), { className: 'notes' });
        ul.append(...nariai);
        document.querySelector('.board')!.replaceWith(ul);
      });
      expect(su, `${adresas}, ${width} px`).toEqual(await vietos());
    }
  }
});

/* Vietinė saugykla – naršyklės failų sistemoje, kurios „Playwright“ „WebKit“ neturi */
test.describe('administravimo langas', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'CMS saugyklai reikia „Chromium“');
  const DUOMENYS = 'src/data/kontaktai.yml';
  const kontaktai = async (page: Page) => YAML.parse((await vietiniaiFailai(page, 'src/data'))['kontaktai.yml']!) as { asmenys: Record<string, string>[]; valdyba: Record<string, string>[] };
  /** Triukšmas vietoj vienos spalvos – kad failas užimtų tiek, kiek tikra nuotrauka, o ne kelis šimtus baitų. */
  const telefonoNuotrauka = async () => ({ name: 'IMG 0001.JPG', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#8fb8cc', noise: { type: 'gaussian', mean: 128, sigma: 20 } } }).jpeg().toBuffer() });

  async function atidarytiKontaktus(page: Page): Promise<void> {
    const pavyzdys = YAML.parse(readFileSync('tests/pavyzdziai/turinys/data/kontaktai.yml', 'utf8')) as object;
    await atidarytiVietineSaugykla(page, {
      [DUOMENYS]: YAML.stringify({ ...pavyzdys, valdyba: [{ vardas: 'Vardenis Pavardenis', pareigos: 'pirmininkas' }, { vardas: 'Ona Bandomoji' }] }),
      'src/content/albumai/nuotraukos/albumo.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>',
    });
    await page.goto('/admin/index.html#/collections/_singletons/entries/kontaktai');
    await page.locator('[data-key-path="asmenys"]').waitFor();
  }
  /** Laukai toliau puslapyje sukuriami tik prie jų priartėjus. */
  async function laukas(page: Page, kelias: string): Promise<Locator> {
    const l = page.locator(`[data-key-path="${kelias}"]`);
    await page.mouse.move(400, 500);
    await expect(async () => {
      if (!(await l.count())) await page.mouse.wheel(0, 400);
      expect(await l.count()).toBe(1);
    }).toPass({ intervals: [150], timeout: 20_000 });
    await l.scrollIntoViewIfNeeded();
    return l;
  }
  const saugoti = (page: Page) => page.getByRole('button', { name: 'Save', exact: true }).click();
  async function ikelti(page: Page, kelias: string): Promise<void> {
    await (await laukas(page, kelias)).getByRole('button', { name: 'Browse' }).click();
    const langas = page.getByRole('dialog', { name: 'Select Image' });
    const [pasirinkimas] = await Promise.all([page.waitForEvent('filechooser'), langas.getByRole('button', { name: 'Upload' }).click()]);
    await pasirinkimas.setFiles(await telefonoNuotrauka());
    await langas.getByRole('button', { name: 'Insert' }).click();
  }

  test('nuotrauka įkeliama, panaudojama antrą kartą ir pašalinama', async ({ page }) => {
    await apsimesti(page, busena(0.13));
    await atidarytiKontaktus(page);
    await ikelti(page, 'asmenys.0.nuotrauka');
    await saugoti(page);
    await expect.poll(() => vietiniaiFailai(page, 'src/data/kontaktu-nuotraukos')).toEqual({ 'img-0001.webp': 'WebP' });
    const NUOTRAUKA = './kontaktu-nuotraukos/img-0001.webp';
    await expect.poll(async () => (await kontaktai(page)).asmenys[0]).toEqual({ pareigos: 'Valdybos pirmininkas', vardas: 'Vardenis Pavardenis', nuotrauka: NUOTRAUKA, telefonas: '0 600 00001' });
    expect((await kontaktai(page)).valdyba).toEqual([{ vardas: 'Vardenis Pavardenis', pareigos: 'pirmininkas' }, { vardas: 'Ona Bandomoji' }]);

    // Lange – tik kontaktų nuotraukos: albumo nuotrauka nesiūloma
    await page.goto('/admin/index.html#/collections/_singletons/entries/kontaktai');
    await (await laukas(page, 'valdyba.0.nuotrauka')).getByRole('button', { name: 'Browse' }).click();
    const langas = page.getByRole('dialog', { name: 'Select Image' });
    await expect(langas).toContainText('img-0001.webp');
    await expect(langas).not.toContainText('albumo');
    await langas.locator('[role="option"]:has(img)').click();
    await langas.getByRole('button', { name: 'Insert' }).click();
    await saugoti(page);
    await expect.poll(async () => (await kontaktai(page)).valdyba[0]).toEqual({ vardas: 'Vardenis Pavardenis', pareigos: 'pirmininkas', nuotrauka: NUOTRAUKA });

    await page.goto('/admin/index.html#/collections/_singletons/entries/kontaktai');
    await (await laukas(page, 'asmenys.0.nuotrauka')).getByRole('button', { name: 'Remove' }).click();
    await saugoti(page);
    await expect.poll(async () => (await kontaktai(page)).asmenys[0]).toEqual({ pareigos: 'Valdybos pirmininkas', vardas: 'Vardenis Pavardenis', telefonas: '0 600 00001' });
  });

  test('kai vietos neužtenka, kontaktai su nauja nuotrauka neišsaugomi', async ({ page }) => {
    await apsimesti(page, busena(0.99999));
    await atidarytiKontaktus(page);
    const pries = await vietiniaiFailai(page, 'src/data');
    await ikelti(page, 'asmenys.1.nuotrauka');
    await saugoti(page);
    await expect(page.getByRole('alert').filter({ hasText: 'Neišsaugota – trūksta vietos.' })).toBeVisible();
    expect(await vietiniaiFailai(page, 'src/data')).toEqual(pries);
    expect(await vietiniaiFailai(page, 'src/data/kontaktu-nuotraukos')).toEqual({});
  });
});
