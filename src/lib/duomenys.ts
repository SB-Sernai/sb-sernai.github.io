/* src/data/*.yml skaitymas. Neužpildyti ar netinkami laukai pakeičiami tuščiais. */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'astro/zod';
import { SEZONAS, TURINYS, ispeti } from './aplinka.ts';
import { DIENU_RAKTAI, arData, type Iso } from './datos.ts';
import type { Rusis } from './atliekos.ts';
import type { Vanduo } from './savaite.ts';

const tekstas = z.unknown().optional().transform((v): string =>
  (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim()));
const tekstai = z.unknown().optional().transform((v): string[] =>
  (Array.isArray(v) ? v : []).filter((x) => x !== null && typeof x !== 'object').map((x) => String(x).trim()).filter(Boolean));
const taip = (numatyta: boolean) => z.unknown().optional().transform((v): boolean => (typeof v === 'boolean' ? v : numatyta));

function skaityti<T extends z.ZodType>(vardas: string, schema: T): z.output<T> {
  let duomenys: unknown = {};
  try {
    duomenys = YAML.parse(readFileSync(path.join(TURINYS, 'data', vardas), 'utf8')) ?? {};
  } catch (e) {
    ispeti(`data/${vardas} nepavyko perskaityti: ${(e as Error).message}`);
  }
  return schema.parse(typeof duomenys === 'object' ? duomenys : {});
}

export const atliekuRusys = (): Rusis[] => skaityti('atlieku-rusys.yml', z.object({
  rusys: z.array(z.object({ id: z.string(), pavadinimas: z.string(), trumpas: z.string(), zymoje: z.string() })),
})).rusys;

export const atliekuNustatymai = () => skaityti('atliekos.yml', z.object({
  automatinis_atnaujinimas: taip(true), vietove: tekstas, priminimas: tekstas, pastabos: tekstai,
}));

/** Kada grafikas paskutinį kartą sutikrintas su šaltiniu. Failą po pirmos sėkmingos patikros sukuria importas;
    /admin jo nežino, todėl išsaugant nustatymus data nedingsta. */
export function grafikasPatikrintas(): Iso | undefined {
  if (!existsSync(path.join(TURINYS, 'data/atlieku-patikra.yml'))) return undefined;
  const { patikrinta } = skaityti('atlieku-patikra.yml', z.object({ patikrinta: tekstas }));
  return arData(patikrinta) ? patikrinta : undefined;
}

export function vanduo(): Vanduo & { pastabos: string[] } {
  const v = skaityti('vanduo.yml', z.object({
    sezonas_vyksta: taip(false),
    sezono_pastaba: tekstas,
    dienos: z.record(z.string(), tekstas).catch({}),
    pastabos: tekstai,
  }));
  return {
    sezonas: SEZONAS ? SEZONAS === 'taip' : v.sezonas_vyksta,
    pastaba: v.sezono_pastaba,
    dienos: DIENU_RAKTAI.map((d) => v.dienos[d] ?? ''),
    pastabos: v.pastabos,
  };
}

export function kontaktai() {
  const k = skaityti('kontaktai.yml', z.object({
    asmenys: z.array(z.object({ pareigos: tekstas, vardas: tekstas, telefonas: tekstas, pastaba: tekstas })).catch([]),
    valdyba: tekstai,
    adresas: tekstas,
    zemelapio_nuoroda: tekstas,
    mokestiniai_lapai: tekstas,
    gavejas: tekstas,
    banko_saskaita: tekstas,
    bankas: tekstas,
    imones_kodas: tekstas,
    epastas: tekstas,
    facebook: tekstas,
  }));
  return {
    ...k,
    asmenys: k.asmenys.filter((a) => a.pareigos || a.vardas),
    zemelapio_nuoroda: k.zemelapio_nuoroda
      || (k.adresas ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(k.adresas)}` : ''),
  };
}

export const svetaine = () => skaityti('svetaine.yml', z.object({
  aprasas: tekstas, savaites_tekstas: tekstas, facebook_rodyti: taip(true), domenas_iki: tekstas,
}));

/** „Sveltia CMS“ versija – iš katalogo vardo, kurį nurodo administravimo puslapis. */
export function cmsVersija(): string | null {
  const html = path.resolve('public/admin/index.html');
  return existsSync(html) ? /sveltia-cms-(\d+\.\d+\.\d+)\//.exec(readFileSync(html, 'utf8'))?.[1] ?? null : null;
}
