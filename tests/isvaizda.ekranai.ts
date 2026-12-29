/* Kiekvienas puslapio tipas kiekviename plotyje: nėra horizontalaus slinkimo, niekas neišlenda
   už krašto, liečiami valdikliai ne mažesni kaip 44 px, nėra klaidų ir išorinių užklausų. */
import { expect, test, type Page } from '@playwright/test';
import { apsimesti, busena } from './cms.ts';

const PUSLAPIAI = [
  '/', '/naujienos/', '/naujienos/2/', '/naujienos/2026-07-25-visi-laukai/', '/renginiai/', '/renginiai/2026-08-01-bandomasis/',
  '/tvarkarasciai/', '/galerija/', '/galerija/2026-07-20-bandomasis/', '/dokumentai/', '/kontaktai/', '/privatumas/', '/404.html',
];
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
      for (const p of PUSLAPIAI) {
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
      expect(kitos).toEqual([]);
      expect(klaidos).toEqual([]);
    });
  });
}
