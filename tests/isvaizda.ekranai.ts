/* Kiekvienas puslapio tipas kiekviename plotyje: nėra horizontalaus slinkimo, niekas neišlenda
   už krašto, liečiami valdikliai ne mažesni kaip 44 px, nėra klaidų ir išorinių užklausų. */
import { expect, test, type Page } from '@playwright/test';
import { apsimesti, busena } from './cms.ts';

const PUSLAPIAI = [
  '/', '/naujienos/', '/naujienos/2/', '/naujienos/2026-07-25-visi-laukai/', '/renginiai/', '/renginiai/2026-08-01-bandomasis/',
  '/tvarkarasciai/', '/galerija/', '/galerija/2026-07-20-bandomasis/', '/dokumentai/', '/kontaktai/', '/privatumas/', '/404.html',
];
/** Kontaktai, kai nuotraukas turi dalis arba visi žmonės (tests/serveris.mjs) – tikroje svetainėje tokių adresų nėra. */
const SU_PORTRETAIS = ['/dalis/kontaktai/', '/visi/kontaktai/'];
const EKRANAI: [number, number][] = [
  [320, 640], [360, 740], [390, 844], [430, 932], [844, 390], [600, 960], [768, 1024], [820, 1180],
  [1024, 768], [1180, 820], [1280, 800], [1440, 900], [1920, 1080],
];

/** Kas netelpa į ekraną ir kurie valdikliai per maži pirštui. */
const patikrinti = (page: Page, telefonas: boolean) => page.evaluate((tikrintiDydi) => {
  const plotis = document.documentElement.clientWidth;
  const matomas = (e: Element): boolean => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.visually-hidden, .skip-link, .sheet');
  const vardas = (e: Element): string => `${e.tagName.toLowerCase()}.${e.className} „${(e.textContent ?? '').trim().slice(0, 40)}“`;
  const islenda: string[] = [];
  const mazi: string[] = [];
  for (const e of document.body.querySelectorAll('*')) {
    if (!matomas(e)) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const slenka = e.parentElement?.closest('.table-wrap');
    if ((r.right > plotis + 0.5 || r.left < -0.5) && !(slenka && slenka.scrollWidth > slenka.clientWidth)) islenda.push(`${vardas(e)} ${Math.round(r.left)}–${Math.round(r.right)}`);
    if (!tikrintiDydi || !e.matches('a, button, input, select, textarea')) continue;
    // Nuorodoms sakinio viduje dydžio reikalavimas netaikomas (WCAG 2.5.8 išimtis)
    const eilute = e.closest('p, li, dd, h2, h3');
    if (e.matches('a:not(.btn)') && eilute && (eilute.textContent ?? '').trim().length > (e.textContent ?? '').trim().length + 3) continue;
    // Lietimo plotas gali būti didesnis už patį elementą (::after), todėl tikrinama, į ką pataikoma
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const v = e.getClientRects()[0] ?? r;
    const pataiko = (dy: number): boolean => e.contains(document.elementFromPoint(v.left + v.width / 2, v.top + v.height / 2 + dy));
    if (r.width < 43.5 || (r.height < 43.5 && !(pataiko(-21) && pataiko(21)))) mazi.push(`${vardas(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  // Žodis antraštėje neperlaužtas per dvi eilutes (jei jame nėra brūkšnelio)
  const lauzyti: string[] = [];
  for (const h of document.querySelectorAll('h1, h2, h3')) {
    if (!matomas(h)) continue;
    const tekstai = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    while (tekstai.nextNode()) {
      for (const z of (tekstai.currentNode.nodeValue ?? '').matchAll(/[^\s–—-]+/g)) {
        const sritis = document.createRange();
        sritis.setStart(tekstai.currentNode, z.index);
        sritis.setEnd(tekstai.currentNode, z.index + z[0].length);
        if (new Set([...sritis.getClientRects()].map((x) => Math.round(x.top))).size > 1) lauzyti.push(z[0]);
      }
    }
  }
  return { lauzyti, slinkimas: document.documentElement.scrollWidth - plotis, islenda: islenda.slice(0, 5), mazi: mazi.slice(0, 8) };
}, telefonas);

for (const [width, height] of EKRANAI) {
  const lieciamas = width <= 1180;
  const telefonas = width <= 430 || height <= 430;
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: lieciamas, isMobile: lieciamas });
    test('visi puslapiai', async ({ page, baseURL }) => {
      const klaidos: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') klaidos.push(`konsolė: ${m.text()}`); });
      page.on('pageerror', (e) => klaidos.push(`skriptas: ${e.message}`));
      page.on('request', (r) => { if (!r.url().startsWith(baseURL ?? '') && !/^(?:data|blob):/.test(r.url()) && !page.url().endsWith('/admin/bukle/')) klaidos.push(`išorinė užklausa: ${r.url()}`); });
      for (const p of [...PUSLAPIAI, ...SU_PORTRETAIS]) {
        await page.goto(p);
        await page.evaluate(() => document.fonts.ready);
        const r = await patikrinti(page, telefonas);
        expect.soft(r, p).toEqual({ lauzyti: [], slinkimas: 0, islenda: [], mazi: [] });
        // Atliekų lentelė telpa be slinkimo visuose pločiuose
        if (p === '/tvarkarasciai/') {
          expect.soft(await page.locator('.table-wrap').evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth).length), 'netelpančių lentelių').toBe(0);
        }
      }
      // Būklės puslapis kreipiasi į „GitHub“; ilgiausi tekstai – kai svetainė nepublikuota
      const { kitos } = await apsimesti(page, busena(0.97, { domenas_iki: '2026-08-10', atliekos: { automatika: true, patikrinta: '2026-07-20', pavyko: false } }), 'talpa');
      await page.goto('/admin/bukle/');
      await expect(page.locator('[data-isvada]')).toContainText('Svetainė neatnaujinama');
      await page.locator('summary').click();
      expect.soft(await patikrinti(page, telefonas), '/admin/bukle/').toEqual({ lauzyti: [], slinkimas: 0, islenda: [], mazi: [] });
      // O ilgiausi planinių darbų sakiniai – kai darbai išjungti
      await apsimesti(page, busena(0.13), 'isjungti');
      await page.reload();
      await expect(page.locator('[data-isvada]')).toContainText('neveikia priminimai');
      expect.soft(await patikrinti(page, telefonas), '/admin/bukle/, darbai išjungti').toEqual({ lauzyti: [], slinkimas: 0, islenda: [], mazi: [] });
      expect(kitos).toEqual([]);
      expect(klaidos).toEqual([]);
    });
  });
}

/* „Tel. +370 600 00001“: rodomas tas pats numeris, kuris surenkamas; santrumpa – ne nuorodos dalis, bet toje pačioje eilutėje */
for (const width of [320, 360, 390, 769, 810, 900, 993, 1280]) {
  test(`telefonų numeriai nelaužomi: ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [p, kiek] of [['/', 1], ['/kontaktai/', 3]] as const) {
      await page.goto(p);
      await page.evaluate(() => document.fonts.ready);
      const telefonai = await page.locator('.tel').evaluateAll((l) => l.map((e) => {
        const a = e.querySelector('a');
        const sritis = document.createRange();
        sritis.selectNodeContents(e);
        const eilutes = [...sritis.getClientRects()].filter((r) => r.width > 0);
        const langelis = e.closest('li, .plot, .person')!;
        const krastas = langelis.getBoundingClientRect().right - parseFloat(getComputedStyle(langelis).paddingRight);
        return {
          tekstas: (e.textContent ?? '').replace(/\s+/g, ' '), nuoroda: (a?.textContent ?? '').replace(/\s/g, '') === a?.getAttribute('href')?.slice(4),
          // Skirtingo dydžio tekstai vienoje eilutėje persidengia aukščiu
          vienojeEiluteje: Math.max(...eilutes.map((r) => r.top)) < Math.min(...eilutes.map((r) => r.bottom)), telpa: Math.max(...eilutes.map((r) => r.right)) <= krastas + 0.5,
        };
      }));
      const tinka = { nuoroda: true, vienojeEiluteje: true, telpa: true };
      expect(telefonai, p).toEqual([...Array(kiek).keys()].map((i) => ({ tekstas: `Tel. +370 600 0000${i + 1}`, ...tinka }))
        .concat([1, 2, 3].map((i) => ({ tekstas: `tel. +370 600 0000${i}`, ...tinka }))));
    }
    await expect(page.locator('.site-footer li', { hasText: 'tel.' }).first()).toHaveText('Pirmininkas – tel. +370 600 00001');
  });
}

/* Slapukų pranešimo svetainėje nėra, nes nėra ko pranešti. Jei šis testas nebepraeina, pirmiausia spręsti dėl
   pranešimo ir privatumo puslapio, o ne taisyti testą. */
test('vieši puslapiai neįrašo slapukų, nenaudoja naršyklės saugyklos ir nesikreipia į kitus serverius', async ({ page, context, baseURL }) => {
  const isorines: string[] = [];
  context.on('request', (r) => { if (!r.url().startsWith(`${baseURL}/`) && !/^(?:data|blob):/.test(r.url())) isorines.push(r.url()); });
  // Visi vieši puslapiai – iš svetainės žemėlapio, todėl nauji patikrinami savaime
  const zemelapis = await (await page.request.get('/sitemap-0.xml')).text();
  const puslapiai = [...[...zemelapis.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1] ?? '').pathname), '/404.html'];
  expect(puslapiai).toEqual(expect.arrayContaining(PUSLAPIAI));
  for (const p of puslapiai) {
    await page.goto(p, { waitUntil: 'networkidle' });
    const irasai = await page.evaluate(async () => ({
      slapukai: document.cookie, localStorage: Object.keys(localStorage), sessionStorage: Object.keys(sessionStorage),
      duomenuBazes: (await indexedDB.databases()).length, tarnybiniai: 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0,
    }));
    expect.soft(irasai, p).toEqual({ slapukai: '', localStorage: [], sessionStorage: [], duomenuBazes: 0, tarnybiniai: 0 });
  }
  expect(await context.cookies()).toEqual([]);
  expect(isorines).toEqual([]);
});
