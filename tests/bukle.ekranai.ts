/* Svetainės būklės puslapis, talpos rodiklis ir įkėlimo kontrolė administravimo lange. Būklės duomenys ir
   „GitHub“ atsakymai – pakeisti (cms.ts), į tinklą nesikreipiama. */
import { expect, test, type Page } from '@playwright/test';
import { NEPUBLIKUOTA, apsimesti, atidarytiCms, busena, prisijungimoLangas, prisijungti } from './cms.ts';

const eilute = (page: Page, id: string) => page.locator(`[data-eilute="${id}"] [data-sakinys]`);

test.describe('būklės puslapis', () => {
  test('viskas gerai', async ({ page }) => {
    const klaidos: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') klaidos.push(m.text()); });
    const uzklausos = await apsimesti(page, busena(0.13));
    await page.goto('/admin/bukle/');
    await expect(page.locator('[data-isvada]')).toHaveText('Viskas gerai.');
    await expect(page.locator('[data-uzimta]')).toHaveText('Užimta 127 MB iš 980 MB (13 %).');
    await expect(page.locator('[data-laisva]')).toHaveText('Laisva 853 MB – dar tilptų apie 2 100 nuotraukų.');
    await expect(page.locator('[data-talpos-busena]')).toHaveText('Vietos pakanka.');
    await expect(page.locator('[data-dydis="nuotraukos"]')).toHaveText('103 MB');
    await expect(page.locator('[data-kiekis="nuotraukos"]')).toHaveText('312 nuotraukų, 12 albumų');
    await expect(eilute(page, 'publikavimas')).toHaveText('Paskutinis išsaugojimas publikuotas. Lankytojai mato 2026 m. liepos 27 d. 09:12 versiją.');
    await expect(eilute(page, 'grafikas')).toHaveText('Tikrinamas automatiškai pirmadieniais, paskutinį kartą – 2026 m. liepos 27 d.');
    await expect(eilute(page, 'savaitinis')).toHaveText('Veikia.');
    await expect(eilute(page, 'priminimai')).toHaveText('Siunčiami dieną prieš išvežimą, apie 17 val.');
    await expect(eilute(page, 'domenas')).toHaveText('sbsernai.lt apmokėtas iki 2029 m. gruodžio 29 d.');
    await expect(page.locator('.bukle__techninis')).not.toHaveAttribute('open');
    await page.locator('summary').click();
    await expect(page.locator('[data-saugykla]')).toHaveText('42 MB');
    await expect(page.locator('[data-irasas] a')).toHaveText('1e13eb3');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    // Juostos dalys – proporcingos visai ribai
    const juosta = await page.locator('.talpa__juosta').evaluate((e) => e.clientWidth);
    const dalys = await page.locator('[data-juosta]').evaluateAll((l) => l.reduce((s, e) => s + e.getBoundingClientRect().width, 0));
    expect(dalys / juosta).toBeCloseTo(0.13, 1);
    expect(uzklausos.api).toHaveLength(3);
    expect(uzklausos.kitos).toEqual([]);
    expect(klaidos).toEqual([]);
  });

  for (const [dalis, isvada, talpa] of [
    [0.75, 'Reikia dėmesio: mažėja vietos.', 'Vietos mažėja.'],
    [0.93, 'Reikia dėmesio: baigiasi vieta.', 'Vieta baigiasi – ištrinkite senus albumus ar dokumentus.'],
  ] as const) {
    test(`užimta ${dalis * 100} %`, async ({ page }) => {
      await apsimesti(page, busena(dalis));
      await page.goto('/admin/bukle/');
      await expect(page.locator('[data-isvada]')).toHaveText(isvada);
      await expect(page.locator('[data-talpos-busena]')).toHaveText(talpa);
    });
  }

  test('nepublikuota dėl vietos', async ({ page }) => {
    await apsimesti(page, busena(0.97), 'talpa');
    await page.goto('/admin/bukle/');
    await expect(page.locator('[data-isvada]')).toHaveText(/^Svetainė neatnaujinama: viršyta talpa\./);
    await expect(page.locator('[data-talpos-busena]')).toHaveText('Svetainė neatnaujinama, kol neatlaisvinsite vietos.');
    await expect(page.locator('[data-laisva]')).toHaveText('Tiek užima lankytojų matoma versija, o paskutinis išsaugojimas nebetilpo.');
    await expect(page.locator('[data-kiekis="nuotraukos"]')).toHaveText('2 328 nuotraukos, 87 albumai');
    await expect(eilute(page, 'publikavimas')).toContainText(`Nepavyko – viršyta talpa. ${NEPUBLIKUOTA}`);
    await expect(eilute(page, 'publikavimas').getByRole('link')).toHaveAttribute('href', /actions\/runs\/7$/);
  });

  test('priminimai el. paštu: išjungti nustatymuose – ne trūkumas', async ({ page }) => {
    await apsimesti(page, busena(0.13, { priminimai: false }), 'priminimas');
    await page.goto('/admin/bukle/');
    await expect(page.locator('[data-isvada]')).toHaveText('Viskas gerai.');
    await expect(eilute(page, 'priminimai')).toHaveText('Išjungti nustatymuose, laiškai nesiunčiami. Įjungti: Turinio valdymas → „Atliekų grafiko nustatymai“ → „Siųsti priminimą el. paštu“.');
    await expect(page.locator('[data-eilute="priminimai"]')).toHaveText(/^–Priminimai el\. paštu – išjungta/);
  });

  for (const [github, isvada, tekstas, adresas] of [
    ['isjungti', 'Reikia dėmesio: išjungtas savaitinis darbas, neveikia priminimai el. paštu.', 'Nesiunčiami: „GitHub“ išjungė jų darbą. Išsaugokite bet ką per /admin, ir įsijungs, arba įjunkite patys: Priminimas apie atliekų išvežimą.', /actions\/workflows\/priminimas\.yml$/],
    ['isjungti ranka', 'Reikia dėmesio: išjungtas savaitinis darbas, neveikia priminimai el. paštu.', 'Nesiunčiami: darbas išjungtas ranka. Įjungti galima „GitHub“: Priminimas apie atliekų išvežimą.', /actions\/workflows\/priminimas\.yml$/],
    ['priminimas', 'Reikia dėmesio: neveikia priminimai el. paštu.', 'Paskutinis paleidimas nepavyko – priminimas galėjo būti neišsiųstas. Darbas „GitHub“', /actions\/runs\/8$/],
  ] as const) {
    test(`priminimai el. paštu: ${github}`, async ({ page }) => {
      await apsimesti(page, busena(0.13), github);
      await page.goto('/admin/bukle/');
      await expect(page.locator('[data-isvada]')).toHaveText(isvada);
      await expect(eilute(page, 'priminimai')).toHaveText(tekstas);
      await expect(eilute(page, 'priminimai').getByRole('link')).toHaveAttribute('href', adresas);
    });
  }

  test('„GitHub“ nepasiekiama – talpa vis tiek rodoma', async ({ page }) => {
    await apsimesti(page, busena(0.13), 'neveikia');
    await page.goto('/admin/bukle/');
    await expect(eilute(page, 'publikavimas')).toHaveText(/^Nepavyko patikrinti, bandykite vėliau\. Lankytojai mato/);
    await expect(eilute(page, 'savaitinis')).toHaveText('Nepavyko patikrinti, bandykite vėliau.');
    await expect(eilute(page, 'priminimai')).toHaveText('Nepavyko patikrinti, bandykite vėliau.');
    await expect(eilute(page, 'domenas')).toContainText('apmokėtas iki');
    await expect(page.locator('[data-uzimta]')).toBeVisible();
    await expect(page.locator('[data-isvada]')).toContainText('nepavyko patikrinti');
  });

  test('„GitHub“ vėluoja – talpa rodoma nelaukiant', async ({ page }) => {
    await apsimesti(page, busena(0.13));
    await page.route('https://api.github.com/**', () => { /* neatsako */ });
    await page.goto('/admin/bukle/');
    await expect(page.locator('[data-uzimta]')).toHaveText('Užimta 127 MB iš 980 MB (13 %).');
    await expect(page.locator('[data-isvada]')).toHaveText('Tikrinama…');
  });

  test('talpos duomenų nėra – kita vis tiek rodoma', async ({ page }) => {
    await apsimesti(page, null);
    await page.goto('/admin/bukle/');
    await expect(page.locator('[data-talpos-klaida]')).toBeVisible();
    await expect(page.locator('[data-talpos-duomenys]')).toBeHidden();
    await expect(eilute(page, 'publikavimas')).toHaveText('Paskutinis išsaugojimas publikuotas.');
    await expect(eilute(page, 'domenas')).toHaveText('Nepavyko patikrinti, bandykite vėliau.');
    await expect(eilute(page, 'priminimai'), 'nežinoma, ar įjungti nustatymuose').toHaveText('Nepavyko patikrinti, bandykite vėliau.');
  });

  test.describe('be „JavaScript“', () => {
    test.use({ javaScriptEnabled: false });
    test('paaiškinta, kodėl nieko nerodoma', async ({ page }) => {
      await page.goto('/admin/bukle/');
      await expect(page.locator('noscript p')).toContainText('Būklei parodyti reikia „JavaScript“');
      await expect(page.locator('noscript p')).toBeVisible();
      await expect(page.getByText('Tikrinama…').first()).toBeHidden();
    });
  });
});

/* CMS bandomoji saugykla yra naršyklės failų sistemoje – „Playwright“ „WebKit“ jos neturi */
test.describe('administravimo langas', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'CMS bandomajai saugyklai reikia „Chromium“');
  const rodiklis = (page: Page) => page.locator('#talpos-rodiklis');

  for (const [width, height] of [[390, 844], [820, 1180], [1280, 800]] as const) {
    test.describe(`${width}×${height}`, () => {
      test.use({ viewport: { width, height }, hasTouch: width < 1000, isMobile: width < 1000 });

      test('rodiklis matomas prisijungus ir nieko neuždengia', async ({ page }) => {
        const uzklausos = await apsimesti(page, busena(0.13));
        await prisijungimoLangas(page);
        await prisijungti(page).waitFor();
        await page.waitForTimeout(1500);
        await expect(rodiklis(page), 'neprisijungus nerodomas').toHaveCount(0);
        expect(uzklausos.api).toEqual([]);

        await prisijungti(page).click();
        await expect(rodiklis(page)).toHaveText('✓Talpa 13 %');
        await expect(rodiklis(page)).toHaveAttribute('href', '/admin/bukle/');
        await expect(rodiklis(page)).toHaveAttribute('target', '_blank');
        for (const kelias of ['#/', '#/collections/naujienos', '#/collections/naujienos/new', '#/collections/albumai/new', '#/assets', '#/collections/_singletons/entries/svetaine']) {
          await page.goto(`/admin/${kelias}`);
          await page.waitForTimeout(600);
          await expect(rodiklis(page), kelias).toBeVisible();
          const r = await page.evaluate(() => {
            const juosta = (document.getElementById('talpos-rodiklis') as HTMLElement).getBoundingClientRect();
            const uzdengti = [...document.querySelectorAll('button, a, input, [role="button"]')]
              .filter((e) => e.id !== 'talpos-rodiklis' && getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().bottom > juosta.top + 0.5)
              .map((e) => e.outerHTML.slice(0, 120));
            return { aukstis: juosta.height, plotis: juosta.width, cms: (document.getElementById('nc-root') as HTMLElement).getBoundingClientRect().bottom - juosta.top, uzdengti };
          });
          expect(r, kelias).toEqual({ aukstis: width < 1000 ? 44 : 32, plotis: width, cms: 0, uzdengti: [] });
        }
        // Publikavimo būsena klausiama ne dažniau kaip kas 10 min. (kiekvienas goto čia lango neperkrauna)
        expect(uzklausos.api).toHaveLength(1);
      });

      test('kai vietos neužtenka, įrašas su nuotrauka neišsaugomas', async ({ page }) => {
        await apsimesti(page, busena(0.99999));
        await atidarytiCms(page);
        await naujasAlbumas(page);
        const pranesimas = page.getByRole('alert').filter({ hasText: 'Neišsaugota – trūksta vietos.' });
        await expect(pranesimas).toContainText(/Laisva 0,1\sMB, reikia apie \d(?:,\d)?\sMB\. Kelkite mažiau/);
        await expect(pranesimas).toBeInViewport({ ratio: 1 });
        await expect(rodiklis(page)).toHaveText('!Talpa 99 % – vieta baigiasi');
        expect(await irasai(page)).toEqual([]);
      });
    });
  }

  test('kai vietos užtenka arba būklė nežinoma – išsaugoma', async ({ page }) => {
    await apsimesti(page, busena(0.5));
    await atidarytiCms(page);
    await naujasAlbumas(page);
    await expect.poll(() => irasai(page)).toEqual(['2026-07-20-bandomasis-azuolynas.yml', 'nuotraukos/foto.webp']);

    await page.route('**/admin/busena.json', (r) => r.abort());
    await page.reload(); // CMS prisijungimą prisimena
    await page.locator('#nc-root nav, #nc-root main').first().waitFor();
    await naujasAlbumas(page, 'Antras');
    await expect.poll(() => irasai(page)).toContain('2026-07-20-antras.yml');
    await expect(rodiklis(page), 'be talpos duomenų rodiklio nėra').toHaveCount(0);
  });

  for (const [dalis, github, tekstas, lygis] of [
    [0.75, 'gerai', '!Talpa 75 % – vietos mažėja', 'demesio'],
    [0.97, 'talpa', '✕Talpa 97 % – svetainė neatnaujinama', 'klaida'],
    [0.13, 'neveikia', '✓Talpa 13 %', 'gerai'],
  ] as const) {
    test(`rodiklis: ${dalis * 100} %, „GitHub“ – ${github}`, async ({ page }) => {
      await apsimesti(page, busena(dalis), github);
      await atidarytiCms(page);
      await expect(rodiklis(page)).toHaveText(tekstas);
      await expect(rodiklis(page)).toHaveAttribute('data-lygis', lygis);
    });
  }

  test('metų grafikas: sąraše be skyriklio, išsaugojus ranka – pažymėtas', async ({ page }) => {
    const uzklausos = await apsimesti(page, busena(0.13));
    await atidarytiCms(page);
    await page.goto('/admin/#/collections/atlieku-grafikai/new');
    await page.getByRole('spinbutton').first().fill('2031');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.goto('/admin/#/collections/atlieku-grafikai');
    await expect(page.locator('main')).toContainText('2031 m.');
    expect(await failas(page, 'src/content/atlieku-grafikai/2031.yml')).toMatch(/saltinis: rankinis/);
    // CMS ir kaskart reikalingos bibliotekos – savame serveryje; iš unpkg.com – tik klausimas, ar yra naujesnė versija
    expect(uzklausos.kitos.filter((u) => u.includes('unpkg.com') && !u.endsWith('/package.json'))).toEqual([]);
  });
});

async function naujasAlbumas(page: Page, vardas = 'Bandomasis ąžuolynas'): Promise<void> {
  await page.goto('/admin/#/collections/albumai/new');
  await page.getByRole('textbox', { name: 'Albumo pavadinimas' }).fill(vardas);
  await page.locator('input[type="date"]').first().fill('2026-07-20');
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: await paveikslas(page) });
  // CMS laukus nupiešia tik jiems patekus į ekraną
  await page.locator('[data-key-path^="nuotraukos"]').first().scrollIntoViewIfNeeded();
  await expect(page.locator('[data-key-path^="nuotraukos"] img[src^="blob:"]').first()).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
}

/** Triukšmas: jo suspausti beveik neįmanoma, todėl failas – tikroviško dydžio. */
async function paveikslas(page: Page): Promise<Buffer> {
  return Buffer.from(await page.evaluate(() => {
    const d = Object.assign(document.createElement('canvas'), { width: 700, height: 500 });
    const k = d.getContext('2d') as CanvasRenderingContext2D;
    const v = k.createImageData(d.width, d.height);
    for (let i = 0; i < v.data.length; i += 4) { v.data.fill(Math.random() * 256, i, i + 3); v.data[i + 3] = 255; }
    k.putImageData(v, 0, 0);
    return (d.toDataURL('image/png').split(',')[1] ?? '');
  }), 'base64');
}

/** Bandomosios CMS saugyklos failai – naršyklės failų sistemoje (OPFS). */
const irasai = (page: Page): Promise<string[]> => page.evaluate(async () => {
  try {
    let k = await navigator.storage.getDirectory();
    for (const v of ['sveltia-cms-test', 'src', 'content', 'albumai']) k = await k.getDirectoryHandle(v);
    const rasti: string[] = [];
    const eik = async (d: FileSystemDirectoryHandle, pradzia: string): Promise<void> => {
      for await (const [v, h] of d as unknown as AsyncIterable<[string, FileSystemHandle]>) {
        if (h.kind === 'directory') await eik(h as FileSystemDirectoryHandle, `${pradzia}${v}/`);
        else rasti.push(pradzia + v);
      }
    };
    await eik(k, '');
    return rasti.sort();
  } catch { return []; }
});
const failas = async (page: Page, kelias: string): Promise<string> => {
  let turinys = '';
  await expect.poll(async () => {
    turinys = await page.evaluate(async (dalys) => {
      try {
        let k = await navigator.storage.getDirectory();
        for (const v of dalys.slice(0, -1)) k = await k.getDirectoryHandle(v);
        return await (await (await k.getFileHandle(dalys.at(-1) ?? '')).getFile()).text();
      } catch { return ''; }
    }, `sveltia-cms-test/${kelias}`.split('/'));
    return turinys;
  }).not.toBe('');
  return turinys;
};
