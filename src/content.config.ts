/* Turinio kolekcijos ir jų schemos. Schemos tyčia atlaidžios: netinkama neprivalomo lauko
   reikšmė laikoma neįvesta, o įrašas be pavadinimo ar datos praleidžiamas su įspėjimu
   (src/lib/irasai.ts) – valdybos nario klaida neturi sustabdyti svetainės kūrimo. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineCollection } from 'astro:content';
import { glob, type Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { arData } from './lib/datos.ts';
import { TURINYS, ispeti } from './lib/aplinka.ts';

const katalogas = (vardas: string): string => path.join(TURINYS, 'content', vardas);

/** Kolekcijos failai. Tuščias katalogas – įprasta būsena (pvz., dokumentų dar nėra), todėl
    glob() įspėjimas apie nerastus failus nerodomas. */
const failai = (vardas: string, pattern: string): Loader => {
  const loader = glob({ pattern, base: pathToFileURL(`${katalogas(vardas)}/`) });
  return {
    ...loader,
    load: (kontekstas) => {
      const logger = Object.create(kontekstas.logger) as typeof kontekstas.logger;
      logger.warn = (zinute) => { if (!zinute.startsWith('No files found')) kontekstas.logger.warn(zinute); };
      return loader.load({ ...kontekstas, logger });
    },
  };
};

const tekstas = z.unknown().optional().transform((v): string | undefined => {
  if (v === null || v === undefined || typeof v === 'object') return undefined;
  return String(v).trim() || undefined;
});

/** Data be laiko. YAML neapgaubtą datą paverčia Date objektu, o CMS gali įrašyti tekstą. */
const data = z.unknown().optional().transform((v): string | undefined => {
  if (v === null || v === undefined || v === '') return undefined;
  const iso = v instanceof Date && !Number.isNaN(v.getTime()) ? v.toISOString().slice(0, 10) : String(v).trim().slice(0, 10);
  if (arData(iso)) return iso;
  ispeti(`netinkama data „${String(v)}“ – laikoma neįvesta`);
  return undefined;
});

const taip = z.unknown().optional().transform((v): boolean => v === true || v === 'true');
const sarasas = <T extends z.ZodType>(elementas: T) =>
  z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined) : []), z.array(elementas));

/** Kelias iki nuotraukos kolekcijos kataloge. Dingęs failas – ne klaida, nuotrauka tiesiog nerodoma. */
const kelias = (kolekcija: string) => (v: unknown): unknown => {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  const failas = v.trim().replace(/^(?:\.\/)?/, './');
  if (existsSync(path.join(katalogas(kolekcija), failas))) return failas;
  ispeti(`${kolekcija}: nerastas nuotraukos failas „${v}“ – nuotrauka nerodoma`);
  return undefined;
};

const priedas = z.object({ pavadinimas: tekstas, failas: tekstas });

const naujienos = defineCollection({
  loader: failai('naujienos', '*.md'),
  schema: ({ image }) => z.object({
    pavadinimas: tekstas,
    data,
    santrauka: tekstas,
    nuotrauka: z.preprocess(kelias('naujienos'), image().optional()),
    nuotraukos_aprasymas: tekstas,
    svarbu: taip,
    svarbu_iki: data,
    priedai: sarasas(priedas),
    saltinis: z.enum(['svetaine', 'facebook']).catch('svetaine'),
    fb_nuoroda: tekstas,
  }),
});

const renginiai = defineCollection({
  loader: failai('renginiai', '*.md'),
  schema: ({ image }) => z.object({
    pavadinimas: tekstas,
    data,
    laikas: tekstas,
    vieta: tekstas,
    nuotrauka: z.preprocess(kelias('renginiai'), image().optional()),
  }),
});

const dokumentai = defineCollection({
  loader: failai('dokumentai', '*.yml'),
  schema: z.object({ pavadinimas: tekstas, kategorija: tekstas, data, aprasymas: tekstas, failas: tekstas }),
});

const albumai = defineCollection({
  loader: failai('albumai', '*.yml'),
  schema: ({ image }) => z.object({
    pavadinimas: tekstas,
    data,
    aprasymas: tekstas,
    nuotraukos: sarasas(z.object({
      nuotrauka: z.preprocess(kelias('albumai'), image().optional()),
      aprasymas: tekstas,
    })),
  }),
});

const atliekuGrafikai = defineCollection({
  loader: failai('atlieku-grafikai', '*.yml'),
  schema: z.object({
    metai: z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
    menesiai: z.record(z.string(), z.record(z.string(), z.unknown()).nullish()).catch({}),
    atnaujinta: data,
    saltinis: z.enum(['automatinis', 'rankinis']).catch('rankinis'),
  }),
});

const puslapiai = defineCollection({
  loader: failai('puslapiai', '*.md'),
  schema: z.object({ pavadinimas: tekstas, aprasas: tekstas, rodyti_porasteje: taip }),
});

export const collections = {
  naujienos, renginiai, dokumentai, albumai, 'atlieku-grafikai': atliekuGrafikai, puslapiai,
};
