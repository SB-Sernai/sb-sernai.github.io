/* src/data/*.yml skaitymas. Neužpildyti ar netinkami laukai pakeičiami tuščiais. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { z } from 'astro/zod';
import { SEZONAS, TURINYS, ispeti } from './aplinka.ts';
import { DIENU_RAKTAI, arData, type Iso } from './datos.ts';
import { metuGrafikai, type Rusis } from './atliekos.ts';
import type { Vanduo } from './savaite.ts';

const tekstas = z.unknown().optional().transform((v): string =>
  (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim()));
const tekstai = z.unknown().optional().transform((v): string[] =>
  (Array.isArray(v) ? v : []).filter((x) => x !== null && typeof x !== 'object').map((x) => String(x).trim()).filter(Boolean));
const taip = (numatyta: boolean) => z.unknown().optional().transform((v): boolean => (typeof v === 'boolean' ? v : numatyta));

/** YAML failo turinys; neperskaičius – klaida. */
function yaml(kelias: string): object {
  try {
    const duomenys: unknown = YAML.parse(readFileSync(path.join(TURINYS, kelias), 'utf8'));
    return typeof duomenys === 'object' && duomenys ? duomenys : {};
  } catch (e) {
    throw new Error(`${kelias} nepavyko perskaityti: ${(e as Error).message}`);
  }
}

function skaityti<T extends z.ZodType>(vardas: string, schema: T): z.output<T> {
  let duomenys = {};
  try {
    duomenys = yaml(`data/${vardas}`);
  } catch (e) {
    ispeti((e as Error).message);
  }
  return schema.parse(duomenys);
}

const RUSYS = z.object({
  rusys: z.array(z.object({ id: z.string(), pavadinimas: z.string(), trumpas: z.string(), zymoje: z.string() })),
});
const ATLIEKOS = z.object({
  automatinis_atnaujinimas: taip(true), vietove: tekstas, priminimas: tekstas, priminimas_el_pastu: taip(true), pastabos: tekstai,
});
/** Metų grafiko laukai, iš kurių sudaromos datos: kolekcijos schemai ir priminimui el. paštu. */
export const GRAFIKO_LAUKAI = {
  metai: z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
  menesiai: z.record(z.string(), z.record(z.string(), z.unknown()).nullish()).catch({}),
};

export const atliekuRusys = (): Rusis[] => skaityti('atlieku-rusys.yml', RUSYS).rusys;
export const atliekuNustatymai = () => skaityti('atliekos.yml', ATLIEKOS);

/** Priminimui el. paštu (scripts/priminimas.mjs) – be „Astro“ kolekcijų. Kitaip nei kuriant svetainę, neperskaitytas
    failas čia yra klaida: raudonas darbas matomas, o tyliai neišsiųsto priminimo niekas nepastebėtų. */
export function priminimoDuomenys() {
  const { rusys } = RUSYS.parse(yaml('data/atlieku-rusys.yml'));
  const failai = readdirSync(path.join(TURINYS, 'content/atlieku-grafikai')).filter((f) => f.endsWith('.yml'))
    .map((f) => ({ id: f.slice(0, -4), ...z.object(GRAFIKO_LAUKAI).parse(yaml(`content/atlieku-grafikai/${f}`)) }));
  return { nustatymai: ATLIEKOS.parse(yaml('data/atliekos.yml')), rusys, grafikai: metuGrafikai(failai, rusys, ispeti) };
}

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

/** Žmonių nuotraukos – šalia kontaktai.yml. /admin jas ten padeda pats (config.yml, laukas „Nuotrauka“). */
const PORTRETAI = 'data/kontaktu-nuotraukos';

/** Įkeltos nuotraukos kelias diske arba ''. Svarbus tik failo vardas: visos nuotraukos – viename kataloge. */
const portretoFailas = z.unknown().optional().transform((v): string => {
  if (typeof v !== 'string' || !v.trim()) return '';
  const failas = path.join(TURINYS, PORTRETAI, path.posix.basename(v.trim().replaceAll('\\', '/')));
  if (statSync(failas, { throwIfNoEntry: false })?.isFile()) return failas;
  ispeti(`kontaktai: nerastas nuotraukos failas „${v}“ – žmogus rodomas be nuotraukos`);
  return '';
});

const NARYS = z.object({ vardas: tekstas, pareigos: tekstas, nuotrauka: portretoFailas });
/** Narys – { vardas, pareigos, nuotrauka }. Priimamas ir senas pavidalas – vien tekstas: taip narius įrašytų /admin
    langas, atidarytas dar su sena konfigūracija. */
const nariai = z.unknown().optional().transform((v) => (Array.isArray(v) ? v : [])
  .map((x: unknown) => NARYS.parse(x && typeof x === 'object' && !Array.isArray(x) ? x : { vardas: x })).filter((x) => x.vardas));

export function kontaktai() {
  const k = skaityti('kontaktai.yml', z.object({
    asmenys: z.array(z.object({ pareigos: tekstas, vardas: tekstas, telefonas: tekstas, pastaba: tekstas, nuotrauka: portretoFailas })).catch([]),
    valdyba: nariai,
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
