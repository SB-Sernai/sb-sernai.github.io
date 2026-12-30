/* Kiek vietos užima sukurta svetainė ir jos būklės failas admin/busena.json. Kiekius ir nustatymus į jį įrašo
   src/pages/admin/busena.json.ts, o dydžius – šis failas, kai dist/ jau visas sukurtas. */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pedsakas, type Busena, type Dydziai } from './bukle.ts';

export const BUSENOS_FAILAS = 'admin/busena.json';

/** Žmonių nuotraukos Kontaktuose (src/pages/portretai/): portretai/<atspaudas>-<plotis>.webp */
const PORTRETAS = /^portretai\/([\da-f]+)-\d+\.webp$/;

/** Kuriai daliai priklauso dist/ failas (`kelias` – su pasvirais brūkšniais, be pradinio).
    _astro/ paveikslėliai yra tik iš turinio: svetainės savieji (piktogramos, bendrinimo) laikomi public/. */
export function kategorija(kelias: string): keyof Omit<Dydziai, 'is_viso'> {
  if (PORTRETAS.test(kelias)) return 'nuotraukos';
  if (/^_astro\/.+\.(?:webp|jpe?g|png|gif|avif|svg|tiff?)$/i.test(kelias)) return 'nuotraukos';
  // dokumentai/index.html – svetainės puslapis, o ne įkeltas failas
  if (kelias.startsWith('dokumentai/') && kelias !== 'dokumentai/index.html') return 'dokumentai';
  return 'svetaine';
}

/** `portretai` – kiek nuotraukų dalyje užima ir kiek yra žmonių nuotraukų: jos dešimtis kartų mažesnės už albumų,
    todėl vidutinį nuotraukos pėdsaką iškreiptų. */
export function dydziai(failai: Iterable<{ kelias: string; baitai: number }>): Dydziai & { dokumentu: number; portretai: { baitai: number; kiekis: number } } {
  const d = { nuotraukos: 0, dokumentai: 0, svetaine: 0, is_viso: 0, dokumentu: 0 };
  const portretai = new Map<string, number>();
  for (const { kelias, baitai } of failai) {
    const portretas = PORTRETAS.exec(kelias)?.[1];
    if (portretas) portretai.set(portretas, (portretai.get(portretas) ?? 0) + baitai);
    const k = kategorija(kelias);
    d[k] += baitai;
    d.is_viso += baitai;
    if (k === 'dokumentai') d.dokumentu++;
  }
  return { ...d, portretai: { baitai: [...portretai.values()].reduce((viso, b) => viso + b, 0), kiekis: portretai.size } };
}

const visiFailai = (dist: string): { kelias: string; baitai: number }[] =>
  readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => {
    const pilnas = path.join(f.parentPath, f.name);
    return { kelias: path.relative(dist, pilnas).replaceAll(path.sep, '/'), baitai: statSync(pilnas).size };
  });

/** Repozitorijos įrašas, iš kurio kuriama: „Actions“ jis gali būti naujesnis už GITHUB_SHA (įrašytas grafikas). */
export function dabartinisIrasas(): string | null {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

/** Būklės failą papildo dydžiais. Jis ir pats užima vietos, todėl perskaičiuojama, kol skaičiai sutampa. */
export function papildytiBusena(dist: string, irasas: string | null, trukme: number): Busena {
  const failas = path.join(dist, BUSENOS_FAILAS);
  const pradine = JSON.parse(readFileSync(failas, 'utf8')) as Busena;
  const kiti = visiFailai(dist).filter((f) => f.kelias !== BUSENOS_FAILAS);
  let savas = 0;
  for (;;) {
    const { dokumentu, portretai, ...d } = dydziai([...kiti, { kelias: BUSENOS_FAILAS, baitai: savas }]);
    const busena: Busena = {
      ...pradine,
      irasas,
      dydziai: d,
      kiekiai: { ...pradine.kiekiai, nuotraukos: pradine.kiekiai.nuotraukos + portretai.kiekis, dokumentai: dokumentu },
      nuotraukos_pedsakas: pedsakas(d.nuotraukos - portretai.baitai, pradine.kiekiai.nuotraukos),
      kurimo_trukme: Math.round(trukme * 10) / 10,
    };
    const tekstas = `${JSON.stringify(busena, null, 2)}\n`;
    const ilgis = Buffer.byteLength(tekstas);
    // Ilgesnis skaičius failą gali tik pailginti, todėl sustojama ir tada, kai jis nebeilgėja
    if (ilgis <= savas) {
      writeFileSync(failas, tekstas.padEnd(savas, '\n'));
      return busena;
    }
    savas = ilgis;
  }
}
