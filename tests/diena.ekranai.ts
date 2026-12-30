/* Kad ir kada puslapis sukurtas, lankytojas neturi nė akimirkai pamatyti neteisingos dienos.
   Bandomoji svetainė sukurta 2026-07-27, laistymo sezono metu, o atidaroma kitomis dienomis. Kad naršyklė
   spėtų parodyti ir nebaigtą puslapį, HTML jai siunčiamas mažais gabalais su pauzėmis, o kas matoma,
   užrašoma kiekviename kadre. */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import type { LentosDuomenys } from '../src/lib/savaite.ts';

interface Vaizdas {
  /** Pagrindinis puslapis. */
  siandien: string; isvezimas: string; vanduo: string; savaitesDiena: string; renginiai: string[]; pranesimas: string;
  /** Tvarkaraščiai: pažymėtas mėnuo ir savaitės diena, artimiausios datos langelis, rodomų metų antraštės. */
  zymes: string[]; langelis: string; busena: string[]; metai: string[];
}

const KURIMO_DIENA: Vaizdas = {
  siandien: 'Pirmadienis, liepos 27 d.', isvezimas: 'Trečiadienį, liepos 29 d. – žaliosios atliekos', vanduo: 'Šiandien netiekiamas',
  savaitesDiena: '27', renginiai: ['2026-08-01', '2026-08-09'], pranesimas: '2026-07-29',
  zymes: ['Liepa', 'Pirmadienis'], langelis: '2026-07-29', busena: ['Šiandien, pirmadienį', 'Vanduo netiekiamas'], metai: ['2026', '2027'],
};
const DIENOS: Record<string, Vaizdas> = {
  '2026-07-27': KURIMO_DIENA,
  // Po 3 dienų: baigėsi naujausio pranešimo galiojimas, vežama šiandien
  '2026-07-30': {
    siandien: 'Ketvirtadienis, liepos 30 d.', isvezimas: 'Šiandien, liepos 30 d. – komunalinės atliekos, plastikas ir popierius', vanduo: '10–12 val.',
    savaitesDiena: '30', renginiai: ['2026-08-01', '2026-08-09'], pranesimas: '2099-01-01',
    zymes: ['Liepa', 'Ketvirtadienis'], langelis: '2026-07-30', busena: ['Šiandien, ketvirtadienį', 'Vanduo tiekiamas 10–12 val.'], metai: ['2026', '2027'],
  },
  // Po 10 dienų: kita savaitė ir kitas mėnuo, pirmasis renginys įvyko
  '2026-08-06': {
    siandien: 'Ketvirtadienis, rugpjūčio 6 d.', isvezimas: 'Ketvirtadienį, rugpjūčio 13 d. – komunalinės atliekos, plastikas ir popierius', vanduo: '10–12 val.',
    savaitesDiena: '6', renginiai: ['2026-08-09'], pranesimas: '2099-01-01',
    zymes: ['Rugpjūtis', 'Ketvirtadienis'], langelis: '2026-08-13', busena: ['Šiandien, ketvirtadienį', 'Vanduo tiekiamas 10–12 val.'], metai: ['2026', '2027'],
  },
  // Po 2 mėnesių: renginių nebeliko
  '2026-09-27': {
    siandien: 'Sekmadienis, rugsėjo 27 d.', isvezimas: 'Antradienį, rugsėjo 29 d. – žaliosios atliekos', vanduo: '10–12 val.',
    savaitesDiena: '27', renginiai: [], pranesimas: '2099-01-01',
    zymes: ['Rugsėjis', 'Sekmadienis'], langelis: '2026-09-29', busena: ['Šiandien, sekmadienį', 'Vanduo tiekiamas 10–12 val.'], metai: ['2026', '2027'],
  },
  // Kiti metai: praėjusių metų lentelė neberodoma
  '2027-01-02': {
    siandien: 'Šeštadienis, sausio 2 d.', isvezimas: 'Ketvirtadienį, sausio 7 d. – stiklas', vanduo: '10–13 val.',
    savaitesDiena: '2', renginiai: [], pranesimas: '2099-01-01',
    zymes: ['Sausis', 'Šeštadienis'], langelis: '2027-01-07', busena: ['Šiandien, šeštadienį', 'Vanduo tiekiamas 10–13 val.'], metai: ['2027'],
  },
};
const ATSARGINIS = 'Savaitės lenta rodoma įjungus „JavaScript“. Atliekų išvežimo ir vandens tiekimo grafikai – puslapyje Tvarkaraščiai.';
const DUOMENU_NEBEPAKANKA = '2028-02-01';

/* Serveris: tie patys puslapiai, tik be data-fiksuota (diena nebe užfiksuota) ir siunčiami dalimis ------ */

const MODULIAI = /<script type="module"[^>]*>([\s\S]*?)<\/script>/g;
/** Kaip pakeisti HTML prieš siunčiant. */
let keisti = (html: string): string => html;
/** Vėluojantis skriptų failas: atiduodamas tik testui leidus. */
let letas: Promise<string> = Promise.resolve('');
let serveris: Server;
let adresas = '';
const miegoti = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

/** Supjausto ties žymomis kas ~300 ženklų ir prieš kiekvieną skriptą. Puslapio antraštė siunčiama viena dalimi:
    perkirpus meniu, jo punktai kompiuteryje pasislenka, bet su diena tai nesusiję. */
function gabalai(html: string): string[] {
  const riba = html.indexOf('</header>');
  const visi = [html.slice(0, riba)];
  for (const zyma of html.slice(riba).split(/(?=<)/)) {
    if (zyma.startsWith('<script') || (visi.at(-1) ?? '').length > 300) visi.push('');
    visi[visi.length - 1] += zyma;
  }
  return visi;
}

test.beforeAll(async ({ baseURL }) => {
  serveris = createServer((uzklausa, atsakymas) => {
    void (async () => {
      if (uzklausa.url === '/letas.js') {
        atsakymas.writeHead(200, { 'content-type': 'text/javascript' }).end(await letas);
        return;
      }
      const a = await fetch(`${baseURL}${uzklausa.url}`);
      const tipas = a.headers.get('content-type') ?? '';
      atsakymas.writeHead(a.status, { 'content-type': tipas });
      if (!tipas.startsWith('text/html')) { atsakymas.end(Buffer.from(await a.arrayBuffer())); return; }
      for (const g of gabalai(keisti((await a.text()).replace(/ data-fiksuota(="")?/, '')))) {
        atsakymas.write(g);
        await miegoti(25);
      }
      atsakymas.end();
    })().catch(() => atsakymas.destroy());
  }).listen(0);
  await new Promise((r) => { serveris.once('listening', r); });
  adresas = `http://localhost:${(serveris.address() as AddressInfo).port}`;
});
test.afterAll(() => { serveris.closeAllConnections(); serveris.close(); });
test.beforeEach(() => { keisti = (html) => html; });

/* Kas matoma ekrane ------------------------------------------------------------------------------------- */

type Kadras = Record<string, string[]>;

/** Užrašo, kas matoma kiekviename kadre (tik pasikeitimus). */
async function sekti(page: Page): Promise<() => Promise<Kadras[]>> {
  await page.addInitScript(() => {
    const matomi = (zyme: string, kas = (e: HTMLElement): string => e.textContent ?? ''): string[] =>
      [...document.querySelectorAll<HTMLElement>(zyme)].filter((e) => e.checkVisibility({ visibilityProperty: true }))
        .map((e) => kas(e).replace(/\s+/g, ' ').trim());
    const kadrai: string[] = [];
    const kadras = (): void => {
      const dabar = JSON.stringify({
        skyriai: matomi('.site-header, h1, h2'),
        siandien: matomi('[data-siandien]'), isvezimas: matomi('[data-isvezimas]'), vanduo: matomi('[data-vanduo]'),
        savaitesDiena: matomi('.day.is-today .day__num'), dienu: matomi('.day', () => 'diena'),
        renginiai: matomi('[data-artimiausi] .event', (e) => e.dataset['renginys'] ?? ''),
        ivyke: matomi('[data-ivyke] .event', (e) => e.dataset['renginys'] ?? ''),
        pranesimas: matomi('.alert', (e) => e.dataset['iki'] ?? ''),
        zymes: matomi('.is-now th'), langelis: matomi('.is-next', (e) => e.dataset['datos'] ?? ''),
        busena: matomi('[data-vanduo-etikete], [data-vanduo-busena]'),
        metai: matomi('[id^="atliekos-"]', (e) => e.id.slice(-4)),
        atsarginis: matomi('[data-be-lentos]'),
      });
      if (dabar !== kadrai.at(-1)) kadrai.push(dabar);
      requestAnimationFrame(kadras);
    };
    kadras();
    Object.assign(window, { kadrai });
  });
  return async () => (await page.evaluate(() => (window as unknown as { kadrai: string[] }).kadrai)).map((k) => JSON.parse(k) as Kadras);
}

/** Kiekviename kadre matoma tik tai, kas teisinga (visa arba kol kas tik pradžia); paskutiniame – viskas. */
function tikrinti(kadrai: Kadras[], laukiama: Record<string, string[]>): void {
  // Naršyklė tikrai rodė ir nebaigtą puslapį
  expect(kadrai.filter((k) => k['skyriai']?.length).length, 'matomų kadrų').toBeGreaterThan(1);
  for (const [kas, teisinga] of Object.entries(laukiama)) {
    const kiti = kadrai.map((k) => k[kas] ?? []).filter((x) => x.some((e, i) => e !== teisinga[i]));
    expect.soft(kiti, `${kas}: matoma tarpiniuose kadruose`).toEqual([]);
    expect.soft(kadrai.at(-1)?.[kas], `${kas}: matoma galiausiai`).toEqual(teisinga);
  }
}

const pagrindinis = (v: Vaizdas): Record<string, string[]> => ({
  siandien: [v.siandien], isvezimas: [v.isvezimas], vanduo: [v.vanduo], savaitesDiena: [v.savaitesDiena],
  dienu: Array<string>(7).fill('diena'), renginiai: v.renginiai, pranesimas: [v.pranesimas], atsarginis: [],
});
const tvarkarasciai = (v: Vaizdas): Record<string, string[]> => ({ zymes: v.zymes, busena: v.busena, metai: v.metai, isvezimas: [v.isvezimas], pranesimas: [v.pranesimas] });

const nustatytiDiena = (page: Page, diena: string): Promise<void> => page.clock.setFixedTime(new Date(`${diena}T09:00:00Z`));

for (const [diena, v] of Object.entries(DIENOS)) {
  test(`sukurta 2026-07-27, atidaryta ${diena}`, async ({ page }) => {
    const klaidos: string[] = [];
    page.on('pageerror', (e) => klaidos.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') klaidos.push(m.text()); });
    await nustatytiDiena(page, diena);
    const kadrai = await sekti(page);

    await page.goto(`${adresas}/`);
    tikrinti(await kadrai(), pagrindinis(v));
    await expect(page.locator('[data-artimiausiu-nera]')).toBeVisible({ visible: !v.renginiai.length });

    await page.goto(`${adresas}/tvarkarasciai/`);
    const matyta = await kadrai();
    tikrinti(matyta, tvarkarasciai(v));
    expect(matyta.at(-1)?.['langelis']).toHaveLength(1);
    expect(matyta.at(-1)?.['langelis']?.[0]).toContain(v.langelis);

    await page.goto(`${adresas}/renginiai/`);
    const ivyke = ['2026-08-09', '2026-08-01'].filter((d) => d < diena);
    tikrinti(await kadrai(), { renginiai: v.renginiai, ivyke });
    await expect(page.locator('[data-ivykusiu-nera]')).toBeVisible({ visible: !ivyke.length });
    expect(klaidos).toEqual([]);
  });
}

/* Bendras skriptas (svetaine.ts) dabar toks mažas, kad „Astro“ jį įrašo į HTML; paaugęs jis vėl taptų
   atskiru /_astro/*.js failu. Todėl abiejuose testuose jis paverčiamas failu, kuris neįsikelia arba vėluoja */

test('atskiras skriptų failas neįsikelia: diena vis tiek teisinga', async ({ page }) => {
  keisti = (html) => html.replace(MODULIAI, '<script type="module" src="/_astro/nera.js"></script>');
  await page.route('**/_astro/*.js', (r) => r.abort());
  await nustatytiDiena(page, '2026-08-06');
  const kadrai = await sekti(page);
  const v = DIENOS['2026-08-06'] as Vaizdas;
  await page.goto(`${adresas}/`);
  tikrinti(await kadrai(), pagrindinis(v));
  await page.goto(`${adresas}/tvarkarasciai/`);
  tikrinti(await kadrai(), tvarkarasciai(v));
});

test('atskiras skriptų failas vėluoja: jam įsikėlus ekrane niekas nepasikeičia', async ({ page, browserName }) => {
  let leisti = (): void => {};
  keisti = (html) => {
    const kodas = [...html.matchAll(MODULIAI)].map((m) => m[1]).join(';\n');
    letas = new Promise((r) => { leisti = () => { r(kodas); }; });
    return html.replace(MODULIAI, '').replace('</body>', '<script type="module" src="/letas.js"></script></body>');
  };
  await nustatytiDiena(page, '2026-08-06');
  const kadrai = await sekti(page);
  await page.goto(`${adresas}/`, { waitUntil: 'commit' });
  await expect(page.locator('.site-footer__base')).toBeAttached();
  await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
  expect(await page.evaluate(() => document.readyState), 'skriptas dar neįsikėlęs').not.toBe('complete');
  tikrinti(await kadrai(), pagrindinis(DIENOS['2026-08-06'] as Vaizdas));
  // „WebKit“ ekrano nuotraukos nedaro, kol puslapis kraunasi, todėl ten tikrinami tik kadrai
  const nuotraukos = async (): Promise<string[]> => {
    const visos: string[] = [];
    if (browserName !== 'chromium') return visos;
    for (const z of ['.alert:visible', '.week', '[data-artimiausi]']) visos.push((await page.locator(z).screenshot()).toString('base64'));
    return visos;
  };
  const pries = await nuotraukos();
  leisti();
  await page.waitForLoadState('load');
  expect((await nuotraukos()).every((n, i) => n === pries[i]), 'vaizdas prieš ir po').toBe(true);
  tikrinti(await kadrai(), pagrindinis(DIENOS['2026-08-06'] as Vaizdas));
});

/* Kai naršyklė dienos nenustatė --------------------------------------------------------------------------- */

/** Nė vienas iš dviejų puslapių neteigia, kuri diena šiandien. */
async function beLentos(page: Page): Promise<void> {
  await page.goto(`${adresas}/`);
  await expect(page.locator('[data-be-lentos]')).toHaveText(ATSARGINIS);
  await expect(page.locator('[data-be-lentos]')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Artimiausia savaitė bendrijoje' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Visi tvarkaraščiai' })).toBeVisible();
  for (const z of ['[data-siandien]', '.week__facts', '.week__strip', '[data-rami]', '[data-priminimas]']) await expect(page.locator(z), z).toBeHidden();
  await page.goto(`${adresas}/tvarkarasciai/`);
  await expect(page.locator('.table:visible')).toHaveCount(3);
  await expect(page.locator('.is-now, .is-next, tr.is-past')).toHaveCount(0);
  await expect(page.locator('.status:visible')).toHaveCount(0);
  await expect(page.getByText('Artimiausias išvežimas').filter({ visible: true })).toHaveCount(0);
}

test('įrašytų duomenų šiandienai nebepakanka: atsarginis sakinys', async ({ page }) => {
  await nustatytiDiena(page, DUOMENU_NEBEPAKANKA);
  // Metų lentelės tada liktų tik paskutinės – čia svarbu, kad niekas nepažymėta
  await page.goto(`${adresas}/tvarkarasciai/`);
  await expect(page.locator('#atliekos-2026')).toBeHidden();
  await expect(page.locator('#atliekos-2027')).toBeVisible();
  await expect(page.locator('.is-now, .is-next, tr.is-past')).toHaveCount(0);
  await expect(page.locator('.status:visible')).toHaveCount(0);
  const kadrai = await sekti(page);
  await page.goto(`${adresas}/`);
  tikrinti(await kadrai(), { siandien: [], isvezimas: [], vanduo: [], dienu: [], renginiai: [], atsarginis: [ATSARGINIS] });
});

test('sugadintas dienos skriptas: atsarginis sakinys, niekas nelieka paslėpta', async ({ page }) => {
  keisti = (html) => html.replace('<script>var sbDiena=', '<script>var sbDiena=;');
  await nustatytiDiena(page, '2026-08-06');
  await beLentos(page);
  await page.goto(`${adresas}/renginiai/`);
  await expect(page.locator('.event:visible')).toHaveCount(2);
});

test('sugadinti lentos duomenys: atsarginis sakinys, renginiai vis tiek teisingi', async ({ page }) => {
  keisti = (html) => html.replace('id="lentos-duomenys">{', 'id="lentos-duomenys">{{');
  await nustatytiDiena(page, '2026-08-06');
  await beLentos(page);
  await page.goto(`${adresas}/`);
  await expect(page.locator('[data-artimiausi] .event:visible')).toHaveCount(1);
});

test.describe('be JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('atsarginis sakinys ir lentelės be žymėjimo; renginiai ir pranešimas – kaip sukurti', async ({ page }) => {
    await beLentos(page);
    await page.goto(`${adresas}/`);
    await expect(page.locator('.event:visible')).toHaveCount(2);
    await expect(page.locator('.alert:visible')).toHaveCount(1);
  });
});

/* Išdėstymas ir atidarytas puslapis -------------------------------------------------------------------------- */

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 800]] as const) {
  test(`pasenęs puslapis nešokinėja: ${width} px`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'layout-shift matuoja tik „Chromium“');
    await page.setViewportSize({ width, height });
    // Savaitės su šventėmis (Naujieji metai, Kalėdos), išvežimo išvakarės su priminimu, vandens skyrius ne sezono metu
    for (const [diena, p] of [
      ['2027-01-02', '/'], ['2027-12-23', '/'], ['2026-12-30', '/'], ['2027-01-02', '/tvarkarasciai/'], ['2026-12-30', '/tvarkarasciai/'],
      ['2026-12-30', '/ne-sezonas/tvarkarasciai/'], ['2027-01-02', '/renginiai/'],
    ] as const) {
      await nustatytiDiena(page, diena);
      await page.goto(`${adresas}${p}`);
      await page.evaluate(() => document.fonts.ready);
      const cls = await page.evaluate(() => new Promise<number>((r) => {
        new PerformanceObserver((s) => { r(s.getEntries().reduce((n, e) => n + (e as unknown as { value: number }).value, 0)); })
          .observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => { r(0); }, 500);
      }));
      expect.soft(cls, `${p} ${diena}`).toBe(0);
    }
  });
}

/* Šventės ir sekmadieniai lentoje ----------------------------------------------------------------------------- */

const RAUDONA = 'rgb(180, 35, 24)';

for (const [diena, raudoni, sventes] of [
  ['2026-08-06', ['9'], []],
  ['2026-12-29', ['1', '3'], ['Naujieji metai']],
  ['2027-01-01', ['1', '3'], ['Naujieji metai']],
  ['2027-01-10', ['10'], []],
  ['2027-12-24', ['24', '25', '26'], ['Kūčios', 'Kalėdos', 'Antroji Kalėdų diena']],
] as const) {
  test(`sukurta 2026-07-27, atidaryta ${diena}: raudonos dienos ir šventės`, async ({ page }) => {
    await nustatytiDiena(page, diena);
    await page.goto(`${adresas}/`);
    await expect(page.locator('.day')).toHaveCount(7);
    // Raudoni ir skaičius, ir dienos pavadinimas; kitose dienose – nė vienas
    const spalvos = await page.locator('.day').evaluateAll((l, r) => l.map((d) => ['.day__num', '.day__name'].map((z) => getComputedStyle(d.querySelector(z)!).color === r)), RAUDONA);
    const skaiciai = await page.locator('.day__num').allTextContents();
    expect(skaiciai.filter((_, i) => spalvos[i]?.[0])).toEqual(raudoni);
    expect(spalvos.map((x) => x[1])).toEqual(spalvos.map((x) => x[0]));
    await expect(page.locator('.day__holiday')).toHaveText([...sventes]);
    await expect(page.locator('.day__holiday a, .day__holiday i')).toHaveCount(0);
  });
}

/** Papildo į HTML įrašytus lentos duomenis. */
const suDuomenimis = (f: (d: LentosDuomenys) => void) => (html: string): string =>
  html.replace(/(id="lentos-duomenys">)(.*?)(<\/script>)/s, (_, pradzia: string, json: string, galas: string) => {
    const d = JSON.parse(json) as LentosDuomenys;
    f(d);
    return pradzia + JSON.stringify(d) + galas;
  });

/** Kiekvienos dienos langelio tekstai: ar neišlenda iš langelio ir ar nepersidengia; ko langelyje neturi būti.
    Tekstas neįeina ir į langelio paraštę, o žodis keliamas tik ten, kur pažymėta (\u00ad). */
const langeliai = (page: Page): Promise<string[]> => page.evaluate(() => {
  const blogai: string[] = [];
  for (const l of document.querySelectorAll<HTMLElement>('.day')) {
    const s = getComputedStyle(l);
    const r = l.getBoundingClientRect();
    const [kaire, desine] = [r.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), r.right - parseFloat(s.paddingRight)];
    const kuri = l.querySelector('.day__num')?.textContent ?? '';
    const dalys = [...l.querySelectorAll('.day__name, .day__num, .day__flag, .day__month, .day__items > li')].filter((e) => e.checkVisibility());
    // Plotis – pačių raidžių, aukštis – elemento: šrifto dėžutė aukštesnė už eilutę
    const plotai = dalys.map((e) => {
      const t: DOMRect[] = [];
      const tekstai = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      while (tekstai.nextNode()) {
        const sritis = document.createRange();
        sritis.selectNodeContents(tekstai.currentNode);
        t.push(...[...sritis.getClientRects()].filter((x) => x.width > 0));
        for (const z of (tekstai.currentNode.nodeValue ?? '').matchAll(/[^\s–-]+/g)) {
          if (z[0].includes('\u00ad')) continue;
          sritis.setStart(tekstai.currentNode, z.index);
          sritis.setEnd(tekstai.currentNode, z.index + z[0].length);
          if (new Set([...sritis.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) blogai.push(`${kuri}: lūžta „${z[0]}“`);
        }
      }
      const { top, bottom } = e.getBoundingClientRect();
      return { e, kaire: Math.min(...t.map((x) => x.left)), desine: Math.max(...t.map((x) => x.right)), virsus: top, apacia: bottom };
    });
    for (const [i, a] of plotai.entries()) {
      if (a.kaire < kaire - 0.5 || a.desine > desine + 0.5 || a.virsus < r.top || a.apacia > r.bottom) blogai.push(`${kuri}: išlenda „${a.e.textContent}“`);
      for (const b of plotai.slice(i + 1)) {
        if (Math.min(a.desine, b.desine) - Math.max(a.kaire, b.kaire) > 0.5 && Math.min(a.apacia, b.apacia) - Math.max(a.virsus, b.virsus) > 0.5) blogai.push(`${kuri}: persidengia „${a.e.textContent}“ ir „${b.e.textContent}“`);
      }
    }
    if (/nenumatyta/i.test(l.textContent ?? '')) blogai.push(`${kuri}: „Nieko nenumatyta“`);
    if (l.querySelector('ul:empty, li:empty')) blogai.push(`${kuri}: tuščias sąrašas`);
    if (l.querySelector('.day__flag') && l.querySelector('.day__month')) blogai.push(`${kuri}: „Šiandien“ kartu su mėnesiu`);
  }
  return blogai;
});

/** Teksto kontrastas su artimiausiu nepermatomu fonu. */
const kontrastai = (page: Page, zyme: string): Promise<number[]> => page.evaluate((z) => {
  const rgb = (t: string): number[] => (t.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  const sviesumas = (c: number[]): number => c.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((n, x, i) => n + x * [0.2126, 0.7152, 0.0722][i]!, 0);
  return [...document.querySelectorAll(z)].filter((e) => e.checkVisibility()).map((e) => {
    let su: Element | null = e;
    while (su && getComputedStyle(su).backgroundColor === 'rgba(0, 0, 0, 0)') su = su.parentElement;
    const [a, b] = [sviesumas(rgb(getComputedStyle(e).color)), sviesumas(su ? rgb(getComputedStyle(su).backgroundColor) : [255, 255, 255])];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
}, zyme);

const SUSIRINKIMAS = { pavadinimas: 'Visuotinis bendrijos narių susirinkimas', nuoroda: '/renginiai/', laikas: '18:00', vieta: 'Bendrijos namelis' };
const SVENTES_LANGELIS = '.day:has(.day__holiday)';

for (const [width, height] of [[320, 640], [360, 740], [390, 844], [820, 1180], [993, 768], [1024, 768], [1100, 800], [1280, 800]] as const) {
  test(`šventė, atliekos ir renginys tame pačiame langelyje: ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const rodyti = async (diena: string, f: (d: LentosDuomenys) => void): Promise<void> => {
      keisti = suDuomenimis(f);
      await nustatytiDiena(page, diena);
      await page.goto(`${adresas}/`);
      await page.evaluate(() => document.fonts.ready);
      expect.soft(await langeliai(page), diena).toEqual([]);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), diena).toBe(0);
      for (const k of await kontrastai(page, '.is-holiday :is(.day__name, .day__num), .day__holiday')) expect.soft(k, `kontrastas ${diena}`).toBeGreaterThanOrEqual(4.5);
    };
    const renginys = (data: string) => (d: LentosDuomenys): void => { d.renginiai.push({ ...SUSIRINKIMAS, data }); };

    // Ilgiausias šventės pavadinimas, dvi atliekų rūšys (kovo 11 d. grafike tikrai yra), vanduo ir renginys: šventė šiandien, po kelių dienų ir paskutinė lentoje
    for (const diena of ['2027-03-05', '2027-03-08', '2027-03-11']) {
      await rodyti(diena, renginys('2027-03-11'));
      const l = page.locator(SVENTES_LANGELIS);
      await expect(l.locator('.day__items > li')).toHaveText(['Nepriklausomybės atkūrimo diena'.replace('klausomy', 'klau\u00adso\u00admy'), /^Vanduo/, /^Komunalinės/, /^Plastikas/, /^Visuotinis bendrijos narių susirinkimas\s*18:00, Bendrijos namelis$/]);
      for (const li of await l.locator('.day__items > li').all()) await expect(li).toBeVisible();
      // Šventė – pirma eilutė, viena visame plotyje
      const [svente, kita] = [await l.locator('.day__holiday').boundingBox(), await l.locator('.day__items > li').nth(1).boundingBox()];
      expect(svente!.y + svente!.height).toBeLessThanOrEqual(kita!.y);
    }
    await rodyti('2027-01-01', (d) => { d.vanduo.sezonas = false; renginys('2027-01-01')(d); });
    await expect(page.locator('.is-today .day__items > li')).toHaveCount(2);
    await rodyti('2027-06-24', (d) => { d.vanduo.sezonas = false; });
    await expect(page.locator('.is-today .day__items > li')).toHaveText(['Rasos ir Joninės', /^Stiklas/]);
    // Įprasta savaitė su tuščiomis dienomis, dvi šventės tą pačią dieną, mėnesio pirmoji ir pirmadienis
    for (const diena of ['2027-01-06', '2026-12-28', '2027-02-01', '2027-12-23']) await rodyti(diena, (d) => { d.vanduo.sezonas = false; });
    await rodyti('2033-04-28', (d) => { d.vanduo.sezonas = false; d.galioja.iki = '2034-01-01'; });
    await expect(page.locator('.day__holiday')).toHaveText(['Tarptautinė darbo diena', 'Motinos diena']);
    // Ilgiausias mėnesio pavadinimas – vienoje eilutėje; siauriausiuose telefonuose be „mėn.“
    await rodyti('2027-07-28', renginys('2027-07-31'));
    const menuo = page.locator('.day__month');
    await expect(menuo).toBeVisible();
    expect(await menuo.evaluate((e: HTMLElement) => e.innerText)).toBe(width > 352 ? 'rugpjūčio mėn.' : 'rugpjūčio');
    expect(await menuo.evaluate((e) => {
      const sritis = document.createRange();
      sritis.selectNodeContents(e);
      return new Set([...sritis.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
    })).toBe(1);
    // Eilutėmis rodomoje lentoje mėnuo – toje pačioje eilutėje kaip skaičius ir diena, net ilgiausia („ketvirtadienis“)
    if (width <= 992) {
      for (const diena of ['2027-07-28', '2026-09-29', '2026-12-28']) {
        await rodyti(diena, (d) => { d.vanduo.sezonas = false; });
        expect.soft(await page.locator('.day__head:has(.day__month)').evaluate((e) => {
          const [skaicius, ...kiti] = [...e.querySelectorAll('.day__num, .day__name, .day__month')].map((x) => x.getBoundingClientRect()).sort((a, b) => b.height - a.height);
          return kiti.every((r) => r.top < skaicius!.bottom && r.bottom > skaicius!.top);
        }), diena).toBe(true);
      }
    }
  });
}

/* Lenta nuo šiandien ir priminimas išvežimo išvakarėse ----------------------------------------------------------- */

for (const [diena, skaiciai] of [
  ['2027-01-10', ['10', '11', '12', '13', '14', '15', '16']],
  ['2026-12-29', ['29', '30', '31', '1', '2', '3', '4']],
  ['2026-08-01', ['1', '2', '3', '4', '5', '6', '7']],
] as const) {
  test(`atidaryta ${diena}: pirmas langelis – šiandiena, praėjusių dienų nėra`, async ({ page }) => {
    await nustatytiDiena(page, diena);
    await page.goto(`${adresas}/`);
    await expect(page.locator('.day__num')).toHaveText([...skaiciai]);
    await expect(page.locator('.day').first()).toHaveClass(/is-today/);
    await expect(page.locator('.day.is-today')).toHaveCount(1);
    await expect(page.locator('.day.is-past')).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Artimiausios septynios dienos' })).toBeVisible();
    await expect(page.locator('.day').first().locator('.day__head')).toHaveText(new RegExp(` ${skaiciai[0]} Šiandien$`));
    if (diena === '2027-01-10') await expect(page.locator('.day:has(.chip--waste) .day__num')).toHaveText('14');
  });
}

const PRIMINIMAS = 'Bandomasis priminimas išvakarėms.';

// Išvežimas – 2026-12-31
for (const [diena, rodomas] of [['2026-12-29', false], ['2026-12-30', true], ['2026-12-31', false]] as const) {
  test(`priminimas, atidaryta ${diena}: ${rodomas ? 'rodomas' : 'nerodomas'}`, async ({ page }) => {
    await nustatytiDiena(page, diena);
    for (const p of ['/', '/tvarkarasciai/']) {
      await page.goto(`${adresas}${p}`);
      const matomi = page.locator('[data-priminimas]:visible');
      await expect(matomi, p).toHaveText(rodomas ? [PRIMINIMAS] : []);
      if (!rodomas) continue;
      const [sakinys, priminimas] = await page.evaluate(() => ['[data-isvezimas]', '[data-priminimas]'].map((z) => {
        const e = [...document.querySelectorAll(z)].find((x) => x.checkVisibility())!;
        const [r, s] = [e.getBoundingClientRect(), getComputedStyle(e)];
        return { virsus: r.top, apacia: r.bottom, kaire: Math.round(r.left), dydis: parseFloat(s.fontSize), storis: s.fontWeight };
      }));
      expect(priminimas!.virsus).toBeGreaterThanOrEqual(sakinys!.apacia - 0.5);
      expect(priminimas!.kaire).toBe(sakinys!.kaire);
      expect(priminimas!.dydis).toBeLessThan(sakinys!.dydis);
      expect(priminimas!.storis).toBe('400');
    }
  });
}

test('priminimas neįrašytas – nerodomas ir išvakarėse', async ({ page }) => {
  keisti = suDuomenimis((d) => { d.priminimas = ''; });
  await nustatytiDiena(page, '2026-12-30');
  await page.goto(`${adresas}/`);
  await expect(page.locator('[data-isvezimas]')).toHaveText(/^Rytoj, gruodžio 31\sd\.\s– /);
  await expect(page.locator('[data-priminimas]')).toBeHidden();
});

test('telefone abu faktai ir priminimas matomi pirmame ekrane', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const diena of ['2026-12-29', '2026-12-30', '2027-01-10']) {
    await nustatytiDiena(page, diena);
    await page.goto(`${adresas}/`);
    // Svarbaus pranešimo juosta būna retai, todėl tikrinama be jos
    await page.addStyleTag({ content: '.alert { display: none !important; }' });
    await page.evaluate(() => document.fonts.ready);
    for (const z of ['.week__title', '[data-isvezimas]', '[data-vanduo]']) await expect(page.locator(z), `${diena} ${z}`).toBeInViewport({ ratio: 1 });
    if (diena === '2026-12-30') await expect(page.locator('[data-priminimas]')).toBeInViewport({ ratio: 1 });
  }
});

/* Tvarkaraščiai --------------------------------------------------------------------------------------------------- */

for (const [diena, metai] of [['2026-12-15', '2026'], ['2027-01-02', '2027']] as const) {
  for (const [width, height] of [[390, 844], [1280, 800]] as const) {
    test(`Tvarkaraščių nuorodos nuveda į skyrius: ${diena}, ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await nustatytiDiena(page, diena);
      for (const [nuoroda, zyme] of [['Atliekų išvežimas', `#atliekos-${metai}`], ['Vanduo laistymui', '#vandens-antraste']] as const) {
        await page.goto(`${adresas}/tvarkarasciai/`);
        await page.locator('.page-links').getByRole('link', { name: nuoroda }).click();
        const antraste = page.locator(zyme);
        // Antraštė atsiduria ekrano viršuje ir niekuo neuždengta
        await expect.poll(() => antraste.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return r.top >= 0 && r.top < innerHeight / 4 && e.contains(document.elementFromPoint(r.left + 5, r.top + r.height / 2));
        }), `${nuoroda}`).toBe(true);
      }
    });
  }
}

test('praėję mėnesiai prislopinti, dabartinis pažymėtas, kitų metų lentelė – įprasta', async ({ page }) => {
  await nustatytiDiena(page, '2026-12-15');
  await page.goto(`${adresas}/tvarkarasciai/`);
  const eilutes = page.locator('[data-atliekos] tbody tr');
  await expect(eilutes).toHaveCount(24);
  const klases = await eilutes.evaluateAll((l) => l.map((e) => e.className));
  expect(klases).toEqual([...Array<string>(11).fill('is-past'), 'is-now', ...Array<string>(12).fill('')]);
  const spalvos = await eilutes.evaluateAll((l) => l.map((e) => [...new Set([...e.children].filter((x) => !x.matches('.table__none')).map((x) => `${getComputedStyle(x).color} ${getComputedStyle(x).backgroundColor}`))].join()));
  expect(new Set(spalvos.slice(0, 11))).toEqual(new Set(['rgb(85, 97, 90) rgba(0, 0, 0, 0)']));
  expect(new Set(spalvos.slice(12))).toEqual(new Set(['rgb(23, 36, 29) rgba(0, 0, 0, 0)']));
  for (const k of await kontrastai(page, 'tr.is-past > *')) expect.soft(k).toBeGreaterThanOrEqual(4.5);
  await nustatytiDiena(page, '2027-01-02');
  await page.goto(`${adresas}/tvarkarasciai/`);
  await expect(page.locator('tr.is-past:visible')).toHaveCount(0);
  await expect(page.locator('[data-atliekos] tr.is-now:visible th')).toHaveText('Sausis');
});

test('vandens grafikas ne sezono metu: paaiškinimas ir prislopinta lentelė; spausdinamas lapas nesikeičia', async ({ page }) => {
  const PAAISKINIMAS = 'Grafikas galioja laistymo sezono metu.';
  await nustatytiDiena(page, '2026-12-15');
  await page.goto(`${adresas}/ne-sezonas/tvarkarasciai/`);
  const lentele = page.locator('[data-vanduo-lentele]');
  const [a, b] = [await page.getByText(PAAISKINIMAS).boundingBox(), await lentele.boundingBox()];
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y);
  await expect(lentele.locator('tbody td').first()).toHaveCSS('color', 'rgb(85, 97, 90)');
  await expect(lentele.locator('.is-now')).toHaveCount(0);
  for (const k of await kontrastai(page, '[data-vanduo-lentele] :is(th, td)')) expect.soft(k).toBeGreaterThanOrEqual(4.5);
  const lapas = (): Promise<string> => page.locator('.sheet[data-lapas="vanduo"]').evaluate((e) => e.outerHTML);
  const neSezono = await lapas();
  expect(neSezono).not.toContain(PAAISKINIMAS);
  await page.goto(`${adresas}/tvarkarasciai/`);
  expect(await lapas()).toBe(neSezono);
  await expect(page.getByText(PAAISKINIMAS)).toHaveCount(0);
  await expect(lentele.locator('tbody td').first()).toHaveCSS('color', 'rgb(23, 36, 29)');
});

test('per vidurnaktį paliktas puslapis atsinaujina grįžus į skirtuką', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-08-01T20:59:00Z'));
  await page.goto(`${adresas}/`);
  await expect(page.locator('[data-siandien]')).toHaveText('Šeštadienis, rugpjūčio 1 d.');
  await expect(page.locator('[data-artimiausi] .event:visible')).toHaveCount(2);
  await page.clock.setFixedTime(new Date('2026-08-01T21:01:00Z'));
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('[data-siandien]')).toHaveText('Sekmadienis, rugpjūčio 2 d.');
  await expect(page.locator('.day.is-today .day__num')).toHaveText('2');
  await expect(page.locator('[data-artimiausi] .event:visible')).toHaveCount(1);
});
