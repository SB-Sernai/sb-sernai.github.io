/* Administravimo langas su bandomąja CMS saugykla (https://sveltiacms.app/docs/backends/test): prisijungti
   nereikia, niekas niekur nesiunčiama. Tikrame lange viskas taip pat, tik saugykla – „GitHub“. */
import type { Locator, Page, Route } from '@playwright/test';
import { TALPOS_RIBA, type Busena } from '../src/lib/bukle.ts';

/** Būklės failas, kai užimta tokia ribos dalis. */
export function busena(dalis: number, keisti: Partial<Busena> = {}): Busena {
  const uzimta = Math.round(TALPOS_RIBA * dalis);
  const dokumentai = Math.min(18_400_000, Math.round(uzimta / 4));
  return {
    sukurta: '2026-07-27T06:12:00.000Z', irasas: '1e13eb3a0c5d4f7b8e9a1b2c3d4e5f6a7b8c9d0e', riba: TALPOS_RIBA,
    dydziai: { nuotraukos: uzimta - dokumentai - 6_100_000, dokumentai, svetaine: 6_100_000, is_viso: uzimta },
    kiekiai: { albumai: Math.round(dalis * 90), nuotraukos: Math.round(dalis * 2400), dokumentai: 23, naujienos: 41, renginiai: 12 },
    nuotraukos_pedsakas: 400_000, kurimo_trukme: 21.4,
    atliekos: { automatika: true, patikrinta: '2026-07-27', pavyko: true }, priminimai: true, domenas_iki: '2029-12-29', cms_versija: '5.26.1', ...keisti,
  };
}

const paleidimas = { id: 7, path: '.github/workflows/deploy.yml', status: 'completed', conclusion: 'success', html_url: 'https://github.com/SB-Sernai/sb-sernai.github.io/actions/runs/7', updated_at: '2026-07-27T06:13:00Z' };
export const NEPUBLIKUOTA = 'Užimta 1 012 MB, o telpa 980 MB: nuotraukos – 987 MB, dokumentai – 19 MB, pati svetainė – 6 MB. Lankytojai mato ankstesnę versiją. Ištrinkite nereikalingus albumus ar dokumentus per /admin – svetainė atsinaujins pati.';

/** „GitHub“ atsakymai: 'gerai', 'talpa' – nepublikuota dėl vietos, 'neveikia' – API nepasiekiama, 'isjungti' ir
    'isjungti ranka' – planiniai darbai išjungti, 'priminimas' – nepavyko paskutinis priminimų darbas. */
export type Github = 'gerai' | 'talpa' | 'neveikia' | 'isjungti' | 'isjungti ranka' | 'priminimas';
function atsakymas(url: string, b: Github): object | undefined {
  if (url.includes('/actions/runs?')) {
    const priminimas = { ...paleidimas, id: 8, path: '.github/workflows/priminimas.yml', conclusion: b === 'priminimas' ? 'failure' : 'success', html_url: paleidimas.html_url.replace(/7$/, '8') };
    return { workflow_runs: [priminimas, { ...paleidimas, conclusion: b === 'talpa' ? 'failure' : 'success' }] };
  }
  if (url.endsWith('/jobs')) return { jobs: [{ name: 'Kūrimas', conclusion: 'failure', check_run_url: 'https://api.github.com/cr/1', steps: [{ name: 'Ar svetainė telpa', conclusion: 'failure' }] }] };
  if (url.endsWith('/annotations')) return [{ annotation_level: 'failure', title: 'Svetainė nepublikuota – viršyta talpa', message: NEPUBLIKUOTA }];
  if (url.includes('/actions/workflows?')) {
    const state = b === 'isjungti' ? 'disabled_inactivity' : b === 'isjungti ranka' ? 'disabled_manually' : 'active';
    return { workflows: ['deploy', 'naktinis', 'priminimas'].map((v) => ({ path: `.github/workflows/${v}.yml`, state })) };
  }
  if (url.endsWith('/sb-sernai.github.io')) return { size: 41_200 };
  return undefined;
}

/** Pakeičia būklės duomenis; į tinklą niekas nesikreipia. `null` – busena.json neįsikelia. */
export async function apsimesti(page: Page, b: Busena | null, github: Github = 'gerai'): Promise<{ api: string[]; kitos: string[] }> {
  const uzklausos = { api: [] as string[], kitos: [] as string[] };
  await page.route((u) => !['localhost', ''].includes(u.hostname), async (r: Route) => {
    const url = r.request().url();
    if (!url.startsWith('https://api.github.com/')) { uzklausos.kitos.push(url); return r.abort(); }
    uzklausos.api.push(url);
    const json = github === 'neveikia' ? undefined : atsakymas(url, github);
    return json ? r.fulfill({ json, headers: { 'Access-Control-Allow-Origin': '*' } }) : r.abort();
  });
  await page.route('**/admin/busena.json', (r) => (b ? r.fulfill({ json: b }) : r.fulfill({ status: 404, body: '' })));
  return uzklausos;
}

export const prisijungti = (page: Page): Locator => page.getByRole('button', { name: /test repository/i });

/** Atidaro CMS prisijungimo langą su bandomąja saugykla. */
export async function prisijungimoLangas(page: Page): Promise<void> {
  // CMS prie adreso prideda parametrą, kad negautų seno failo iš podėlio
  await page.route(/\/admin\/config\.yml/, async (r) => {
    const a = await r.fetch();
    return r.fulfill({ response: a, body: (await a.text()).replace('name: github', 'name: test-repo') });
  });
  await page.goto('/admin/');
}

export async function atidarytiCms(page: Page): Promise<void> {
  await prisijungimoLangas(page);
  await prisijungti(page).click();
  await page.locator('#nc-root nav, #nc-root main').first().waitFor();
}

/** CMS vietinės repozitorijos režimu („Work with Local Repository“): katalogo pasirinkimo langas vietoj disko grąžina
    naršyklės failų sistemos katalogą su `failai`. Taip įrašas atidaromas su turiniu – bandomoji saugykla tuščia. */
export async function atidarytiVietineSaugykla(page: Page, failai: Record<string, string>): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { showDirectoryPicker: () => Promise<unknown> }).showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('repo');
  });
  await page.goto('/admin/index.html');
  await page.evaluate(async (visi) => {
    const saknis = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo', { create: true });
    for (const [kelias, tekstas] of visi) {
      const dalys = kelias.split('/');
      let katalogas = saknis;
      for (const d of dalys.slice(0, -1)) katalogas = await katalogas.getDirectoryHandle(d, { create: true });
      const w = await (await katalogas.getFileHandle(dalys.at(-1)!, { create: true })).createWritable();
      await w.write(tekstas);
      await w.close();
    }
    // CMS katalogą priima tik tada, kai jame yra .git
  }, Object.entries({ '.git/HEAD': 'ref: refs/heads/main\n', ...failai }));
  await page.getByRole('button', { name: /local repository/i }).click();
  await page.locator('#nc-root nav, #nc-root main').first().waitFor();
}

/** Katalogo failai vietinėje saugykloje: vardas → turinys (nuotraukoms – tik tipas pagal pirmus baitus). */
export const vietiniaiFailai = (page: Page, katalogas: string): Promise<Record<string, string>> => page.evaluate(async (kelias) => {
  const rasti: Record<string, string> = {};
  try {
    let k = await (await navigator.storage.getDirectory()).getDirectoryHandle('repo');
    for (const d of kelias.split('/')) k = await k.getDirectoryHandle(d);
    for await (const [vardas, f] of k as unknown as AsyncIterable<[string, FileSystemHandle]>) {
      if (f.kind !== 'file') continue;
      const turinys = await (await (f as FileSystemFileHandle).getFile()).text();
      rasti[vardas] = turinys.startsWith('RIFF') && turinys.slice(8, 12) === 'WEBP' ? 'WebP' : turinys;
    }
  } catch { /* katalogo dar nėra */ }
  return rasti;
}, katalogas);
