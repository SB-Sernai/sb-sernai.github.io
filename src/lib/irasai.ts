/* Turinio kolekcijų įrašai, paruošti puslapiams: patikrinti, surikiuoti, su adresais. */
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry, type CollectionKey } from 'astro:content';
import { SIANDIEN, TURINYS, VIESAS, ispeti } from './aplinka.ts';
import { metuDatos, sujungti, type IsvezimoDatos } from './atliekos.ts';
import { pridetiDienu, type Iso } from './datos.ts';
import { atliekuNustatymai, atliekuRusys, vanduo } from './duomenys.ts';
import { atkoduoti } from './publikuojami-dokumentai.ts';
import { galiojimas, type LentosDuomenys, type LentosRenginys } from './savaite.ts';
import { istrauka, tarpai } from './tekstas.ts';

export type Naujiena = CollectionEntry<'naujienos'> & { data: { pavadinimas: string; data: Iso } };
export type Renginys = CollectionEntry<'renginiai'> & { data: { pavadinimas: string; data: Iso } };

/** Kolekcijos įrašai. Tuščia kolekcija – įprasta būsena, o getCollection() dėl jos įspėtų. */
async function kolekcija<K extends CollectionKey>(vardas: K): Promise<CollectionEntry<K>[]> {
  const katalogas = path.join(TURINYS, 'content', vardas);
  const yra = existsSync(katalogas) && readdirSync(katalogas).some((f) => /\.(md|yml)$/.test(f));
  return yra ? await getCollection(vardas) : [];
}

/** Palieka tik įrašus, turinčius privalomus laukus; apie kitus įspėja. */
function tinkami<T extends { id: string; data: Record<string, unknown> }>(kolekcija: string, irasai: T[], laukai: string[]): T[] {
  return irasai.filter((e) => {
    const truksta = laukai.filter((l) => !e.data[l]);
    if (truksta.length) ispeti(`${kolekcija}/${e.id}: neužpildyta „${truksta.join('“, „')}“ – įrašas nerodomas`);
    return !truksta.length;
  });
}

const naujausiVirsuje = (a: { id: string; data: { data: Iso } }, b: { id: string; data: { data: Iso } }): number =>
  b.data.data.localeCompare(a.data.data) || b.id.localeCompare(a.id);

export async function naujienos(): Promise<Naujiena[]> {
  return (tinkami('naujienos', await kolekcija('naujienos'), ['pavadinimas', 'data']) as Naujiena[]).sort(naujausiVirsuje);
}

export const naujienosAdresas = (n: { id: string }): string => `/naujienos/${n.id}/`;
export const naujienosSantrauka = (n: Naujiena, riba = 220): string => tarpai(n.data.santrauka ?? istrauka(n.body ?? '', riba));

/** Svarbūs pranešimai, kurie dar galioja; naujausias pirmas. */
export async function svarbios(): Promise<{ naujiena: Naujiena; iki: Iso }[]> {
  return (await naujienos())
    .filter((n) => n.data.svarbu)
    .map((naujiena) => ({ naujiena, iki: naujiena.data.svarbu_iki ?? pridetiDienu(naujiena.data.data, 14) }))
    .filter(({ iki }) => iki >= SIANDIEN);
}

export async function renginiai(): Promise<{ artimiausi: Renginys[]; ivyke: Renginys[]; visi: Renginys[] }> {
  const visi = (tinkami('renginiai', await kolekcija('renginiai'), ['pavadinimas', 'data']) as Renginys[])
    .sort((a, b) => a.data.data.localeCompare(b.data.data) || (a.data.laikas ?? '').localeCompare(b.data.laikas ?? ''));
  return {
    visi,
    artimiausi: visi.filter((r) => r.data.data >= SIANDIEN),
    ivyke: visi.filter((r) => r.data.data < SIANDIEN).reverse(),
  };
}

export const renginioAdresas = (r: { id: string }): string => `/renginiai/${r.id}/`;

/* Dokumentai ------------------------------------------------------------------ */

export const KATEGORIJOS = [
  'Įstatai ir taisyklės', 'Susirinkimų protokolai', 'Finansai ir mokesčiai', 'Blankai ir prašymai', 'Kita',
] as const;

export interface Failas { pavadinimas: string; adresas: string; baitai: number; pletinys: string }

/** Patikrina, ar įkeltas failas yra public/ kataloge, ir sužino jo dydį. */
export function failas(kur: string, pavadinimas: string | undefined, adresas: string | undefined): Failas | null {
  if (!adresas) return null;
  try {
    const vietinis = `/${atkoduoti(adresas).replace(/^\/+/, '')}`;
    const pilnas = path.join(VIESAS, vietinis);
    if (!pilnas.startsWith(VIESAS)) throw new Error('už katalogo ribų');
    return {
      pavadinimas: pavadinimas ?? path.basename(vietinis),
      adresas: encodeURI(vietinis).replace(/[?#]/g, encodeURIComponent),
      baitai: statSync(pilnas).size,
      pletinys: path.extname(vietinis).slice(1).toUpperCase() || 'PDF',
    };
  } catch {
    ispeti(`${kur}: nerastas failas „${adresas}“ – nerodomas`);
    return null;
  }
}

export interface Dokumentas extends Failas { data: Iso; aprasymas: string | undefined; kategorija: string }

export async function dokumentai(): Promise<{ kategorija: string; dokumentai: Dokumentas[] }[]> {
  const visi = tinkami('dokumentai', await kolekcija('dokumentai'), ['pavadinimas', 'data', 'failas'])
    .flatMap((d): Dokumentas[] => {
      const f = failas(`dokumentai/${d.id}`, d.data.pavadinimas, d.data.failas);
      const kategorija = KATEGORIJOS.find((k) => k === d.data.kategorija) ?? 'Kita';
      return f ? [{ ...f, data: d.data.data as Iso, aprasymas: d.data.aprasymas, kategorija }] : [];
    })
    .sort((a, b) => b.data.localeCompare(a.data) || a.pavadinimas.localeCompare(b.pavadinimas, 'lt'));
  return KATEGORIJOS.map((kategorija) => ({ kategorija, dokumentai: visi.filter((d) => d.kategorija === kategorija) }))
    .filter((g) => g.dokumentai.length);
}

/* Albumai --------------------------------------------------------------------- */

export interface Nuotrauka { vaizdas: ImageMetadata; aprasymas: string }
export interface Albumas { id: string; adresas: string; pavadinimas: string; data: Iso; aprasymas: string | undefined; nuotraukos: Nuotrauka[] }

export async function albumai(): Promise<Albumas[]> {
  return tinkami('albumai', await kolekcija('albumai'), ['pavadinimas', 'data'])
    .map((a): Albumas => ({
      id: a.id,
      adresas: `/galerija/${a.id}/`,
      pavadinimas: a.data.pavadinimas as string,
      data: a.data.data as Iso,
      aprasymas: a.data.aprasymas,
      nuotraukos: a.data.nuotraukos.flatMap((n) => (n.nuotrauka ? [{ vaizdas: n.nuotrauka, aprasymas: n.aprasymas ?? '' }] : [])),
    }))
    .filter((a) => a.nuotraukos.length || void ispeti(`albumai/${a.id}: nėra nė vienos nuotraukos – albumas nerodomas`))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
}

/* Atliekų grafikas ir savaitės lenta ------------------------------------------- */

export interface MetuGrafikas { metai: number; datos: IsvezimoDatos; atnaujinta: Iso | undefined; automatinis: boolean }

export async function atliekuGrafikai(): Promise<MetuGrafikas[]> {
  const rusys = atliekuRusys();
  const pagalMetus = new Map<number, MetuGrafikas>();
  for (const g of (await kolekcija('atlieku-grafikai')).sort((a, b) => a.id.localeCompare(b.id))) {
    const { metai, menesiai, atnaujinta, saltinis } = g.data;
    if (!metai) {
      ispeti(`atlieku-grafikai/${g.id}: nenurodyti metai – grafikas nerodomas`);
      continue;
    }
    if (pagalMetus.has(metai)) ispeti(`atlieku-grafikai/${g.id}: ${metai} m. grafikas įvestas du kartus – naudojamas pirmasis`);
    else pagalMetus.set(metai, { metai, datos: metuDatos(metai, menesiai, rusys, ispeti), atnaujinta, automatinis: saltinis === 'automatinis' });
  }
  return [...pagalMetus.values()].sort((a, b) => a.metai - b.metai);
}

/** Duomenys savaitės lentai, kurią piešia naršyklė: nuo savaitės prieš kūrimą iki grafiko pabaigos. */
export async function lentosDuomenys(): Promise<LentosDuomenys> {
  const visos = sujungti((await atliekuGrafikai()).map((g) => g.datos));
  const galioja = galiojimas(SIANDIEN, visos);
  // Kūrimo režime įrašoma viskas, kad būtų galima pasižiūrėti ir praėjusią dieną (/?diena=…)
  if (import.meta.env.DEV) galioja.nuo = '2000-01-01';
  const { nuo } = galioja;
  const { sezonas, pastaba, dienos } = vanduo();
  return {
    galioja,
    rusys: atliekuRusys().map(({ id, zymoje }) => ({ id, zymoje })),
    datos: Object.fromEntries(Object.entries(visos).map(([id, datos]) => [id, datos.filter((d) => d >= nuo)])),
    priminimas: atliekuNustatymai().priminimas,
    vanduo: { sezonas, pastaba, dienos },
    renginiai: (await renginiai()).visi.filter((r) => r.data.data >= nuo).map((r): LentosRenginys => ({
      data: r.data.data,
      pavadinimas: r.data.pavadinimas,
      nuoroda: renginioAdresas(r),
      ...(r.data.laikas ? { laikas: r.data.laikas } : {}),
      ...(r.data.vieta ? { vieta: r.data.vieta } : {}),
    })),
  };
}

/* Laisvi puslapiai -------------------------------------------------------------- */

const UZIMTI = new Set([
  'naujienos', 'renginiai', 'tvarkarasciai', 'galerija', 'dokumentai', 'kontaktai', 'admin', 'index', '404', 'rss', '_astro',
]);

export async function laisviPuslapiai(): Promise<CollectionEntry<'puslapiai'>[]> {
  return tinkami('puslapiai', await kolekcija('puslapiai'), ['pavadinimas']).filter((p) => {
    if (UZIMTI.has(p.id)) ispeti(`puslapiai/${p.id}: toks adresas jau užimtas – puslapis nekuriamas, pervadinkite jį`);
    return !UZIMTI.has(p.id);
  });
}
