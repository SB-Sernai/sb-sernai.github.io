/* Svetainės talpa ir būklė: ribos, būsenos ir jų paaiškinimai žodžiais. Naudojama kuriant (busena.json),
   „Actions“ (scripts/talpa.mjs), būklės puslapyje ir administravimo lange, todėl čia – jokių failų ir tinklo. */
import { SVETAINE } from './adresas.ts';
import { arData, ilgaData, type Iso } from './datos.ts';
import { kiekis } from './tekstas.ts';

/** Daugiausia tiek baitų gali užimti publikuojama svetainė (visas dist/). „GitHub Pages“ leidžia 1 GB;
    2 % palikta atsargai. https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits */
export const TALPOS_RIBA = 980_000_000;

/** Darbo „Kūrimas“ laiko riba minutėmis. Turi sutapti su deploy.yml `timeout-minutes` (tai tikrina testas). */
export const LAIKO_RIBA = 30;

/** Kiek vietos svetainėje užima nuotrauka su visais dydžiais, palyginti su įkeliamu failu, ir kiek jos
    vidutiniškai užima. Išmatuota su 1000 nuotraukų, sumažintų taip, kaip mažina /admin (1600 px, kokybė 80):
    1,31 karto ir 279 KB. Koeficientas suapvalintas į didesnę pusę – mažesnėms nuotraukoms jis didesnis. */
export const NUOTRAUKOS_KOEFICIENTAS = 1.35;
export const NUOTRAUKOS_PEDSAKAS = 280_000;
/** Mažiau nuotraukų turinčios svetainės vidurkis dar nieko nesako – vertinama pagal išmatuotą. */
const PAKANKA_VIDURKIUI = 30;

const MAZEJA = 0.7;
const BAIGIASI = 0.9;
const DOMENAS_DEMESIO = 90;
const DOMENAS_KLAIDA = 30;

export const BUKLES_PUSLAPIS = `${SVETAINE}/admin/bukle/`;

export interface Dydziai { nuotraukos: number; dokumentai: number; svetaine: number; is_viso: number }
export interface GrafikoPatikra { patikrinta: Iso | null; pavyko: boolean }

/** Failas admin/busena.json */
export interface Busena {
  sukurta: string;
  irasas: string | null;
  riba: number;
  dydziai: Dydziai;
  kiekiai: { albumai: number; nuotraukos: number; dokumentai: number; naujienos: number; renginiai: number };
  /** Vidutiniškai tiek vietos užima viena nuotrauka su visais dydžiais. */
  nuotraukos_pedsakas: number;
  /** Sekundėmis */
  kurimo_trukme: number;
  atliekos: { automatika: boolean } & GrafikoPatikra;
  /** Ar nustatymuose įjungti priminimai el. paštu */
  priminimai: boolean;
  domenas_iki: Iso | null;
  cms_versija: string | null;
}

/** Ar tai tikrai būklės failas, o ne, pvz., klaidos puslapis ar seno pavidalo duomenys. */
export function arBusena(x: unknown): x is Busena {
  const b = x as Partial<Busena> | null;
  return typeof b?.sukurta === 'string' && typeof b.riba === 'number' && b.riba > 0
    && typeof b.dydziai?.is_viso === 'number' && typeof b.dydziai.nuotraukos === 'number'
    && typeof b.dydziai.dokumentai === 'number' && typeof b.dydziai.svetaine === 'number'
    && typeof b.kiekiai?.nuotraukos === 'number' && typeof b.atliekos === 'object';
}

/* Skaičiai žodžiais ------------------------------------------------------------ */

const TARPAS = '\u00a0';
export const tukstanciai = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, TARPAS);

/** 124 MB, 8,4 MB, 1 012 MB. Čia, kaip ir ribai, 1 MB – milijonas baitų. */
export function mb(baitai: number): string {
  const m = baitai / 1e6;
  const t = m < 9.95 ? m.toFixed(1).replace('.', ',').replace(/,0$/, '') : tukstanciai(Math.round(m));
  return `${baitai > 0 && m < 0.05 ? '0,1' : t}${TARPAS}MB`;
}

/** Apvalinama taip, kad skaičius neprieštarautų būsenai: 89,9 % – ne 90 %, viršyta riba – ne 100 %, o užimta
    vieta – niekada ne 0 %. */
export function procentai(uzimta: number, riba: number): number {
  const p = Math.floor((uzimta / riba) * 100 + 1e-9);
  return uzimta > riba ? Math.max(101, p) : uzimta > 0 ? Math.max(1, p) : 0;
}

/** „apie 2 100 nuotraukų“ – du reikšminiai skaitmenys, žemyn. */
export function telpaNuotrauku(laisva: number, pedsakas: number): string {
  const n = Math.max(0, Math.floor(laisva / pedsakas));
  const zingsnis = 10 ** Math.max(0, String(n).length - 2);
  const apvalus = Math.floor(n / zingsnis) * zingsnis;
  const zodziai = kiekis(apvalus, 'nuotrauka', 'nuotraukos', 'nuotraukų');
  return zodziai.replace(/^\d+/, tukstanciai(apvalus));
}

export const pedsakas = (nuotraukuBaitai: number, nuotrauku: number): number =>
  (nuotrauku >= PAKANKA_VIDURKIUI ? Math.round(nuotraukuBaitai / nuotrauku) : NUOTRAUKOS_PEDSAKAS);

/* Talpa ------------------------------------------------------------------------ */

export type Lygis = 'gerai' | 'demesio' | 'klaida';
export type TalposBusena = 'iprasta' | 'mazeja' | 'baigiasi' | 'virsyta';

export function talposBusena(uzimta: number, riba: number): TalposBusena {
  if (uzimta > riba) return 'virsyta';
  const dalis = uzimta / riba;
  return dalis >= BAIGIASI ? 'baigiasi' : dalis >= MAZEJA ? 'mazeja' : 'iprasta';
}

export const TALPOS_LYGIS: Record<TalposBusena, Lygis> = { iprasta: 'gerai', mazeja: 'demesio', baigiasi: 'demesio', virsyta: 'klaida' };
export const TALPOS_TEKSTAS: Record<TalposBusena, string> = {
  iprasta: 'Vietos pakanka',
  mazeja: 'Vietos mažėja',
  baigiasi: 'Vieta baigiasi – ištrinkite senus albumus ar dokumentus',
  virsyta: 'Svetainė neatnaujinama, kol neatlaisvinsite vietos',
};

export const arPublikuoti = (uzimta: number, riba: number = TALPOS_RIBA): boolean => uzimta <= riba;

export const pagalKategorijas = (d: Dydziai): string =>
  `nuotraukos – ${mb(d.nuotraukos)}, dokumentai – ${mb(d.dokumentai)}, pati svetainė – ${mb(d.svetaine)}`;

/** Viešas klaidos pranešimas, kai versija nepublikuojama. */
export const VIRSYTA_ANTRASTE = 'Svetainė nepublikuota – viršyta talpa';
export const virsytaPranesimas = (d: Dydziai, riba: number): string =>
  `Užimta ${mb(d.is_viso)}, o telpa ${mb(riba)}: ${pagalKategorijas(d)}. Lankytojai mato ankstesnę versiją. `
  + 'Ištrinkite nereikalingus albumus ar dokumentus per /admin – svetainė atsinaujins pati.';

/* Domenas --------------------------------------------------------------------- */

const PARA = 86_400_000;
export function domenas(iki: Iso | null | undefined, siandien: Iso): { lygis: Lygis; tekstas: string } {
  if (!iki || !arData(iki)) {
    return { lygis: 'demesio', tekstas: 'Nežinoma, iki kada apmokėtas sbsernai.lt – įrašykite datą „Svetainės nustatymuose“.' };
  }
  const liko = Math.round((Date.parse(iki) - Date.parse(siandien)) / PARA);
  const data = ilgaData(iki);
  if (liko < 0) return { lygis: 'klaida', tekstas: `sbsernai.lt buvo apmokėtas iki ${data} Pratęskite domeną ir pataisykite datą „Svetainės nustatymuose“.` };
  const tekstas = `sbsernai.lt apmokėtas iki ${data}`;
  if (liko >= DOMENAS_DEMESIO) return { lygis: 'gerai', tekstas };
  const dienu = liko ? `Liko ${kiekis(liko, 'diena', 'dienos', 'dienų').replace(' ', TARPAS)}` : 'Šiandien – paskutinė diena';
  return { lygis: liko < DOMENAS_KLAIDA ? 'klaida' : 'demesio', tekstas: `${tekstas} ${dienu} – pratęskite ir pataisykite datą „Svetainės nustatymuose“.` };
}

/* Atliekų grafikas -------------------------------------------------------------- */

/** Patikra vyksta ne per kiekvieną kūrimą, todėl jos rezultatas perimamas iš anksčiau publikuotos būklės.
    `baigtis` – šio darbo žingsnio „Atliekų grafiko patikra“ (outcome); `irasyta` – data iš atlieku-patikra.yml. */
export function grafikoPatikra({ baigtis, ankstesne, irasyta, siandien }:
{ baigtis?: string | undefined; ankstesne?: GrafikoPatikra | undefined; irasyta: Iso | undefined; siandien: Iso }): GrafikoPatikra {
  if (baigtis === 'success') return { patikrinta: siandien, pavyko: true };
  const datos = [ankstesne?.patikrinta, irasyta].filter((d): d is Iso => typeof d === 'string' && arData(d)).sort();
  return { patikrinta: datos.at(-1) ?? null, pavyko: baigtis === 'failure' ? false : ankstesne?.pavyko !== false };
}

export function grafikas({ automatika, patikrinta, pavyko }: Busena['atliekos']): { lygis: Lygis; tekstas: string } {
  if (!automatika) return { lygis: 'gerai', tekstas: 'Automatinis tikrinimas išjungtas, grafikas tvarkomas ranka.' };
  const data = patikrinta && arData(patikrinta) ? ilgaData(patikrinta) : '';
  if (!pavyko) return { lygis: 'demesio', tekstas: `Paskutinė patikra nepavyko.${data ? ` Paskutinį kartą pavyko ${data}` : ''}` };
  return { lygis: 'gerai', tekstas: `Tikrinamas automatiškai pirmadieniais${data ? `, paskutinį kartą – ${data}` : '.'}` };
}

/* Bendra išvada ------------------------------------------------------------------ */

export interface Isvadai {
  talpa: TalposBusena;
  domenas: Lygis;
  grafikas: Lygis;
  /** Kodėl nepublikuota; undefined – publikuota arba dar vyksta */
  nepublikuota?: string | undefined;
  /** Nepavyko sužinoti, ar paskutinis išsaugojimas publikuotas */
  nezinoma?: boolean;
  savaitinisIsjungtas?: boolean;
  /** Įjungti nustatymuose, bet jų darbas išjungtas arba nepavyko */
  priminimaiNeveikia?: boolean;
}

export function isvada(b: Isvadai): { lygis: Lygis; tekstas: string } {
  if (b.talpa === 'virsyta') return { lygis: 'klaida', tekstas: 'Svetainė neatnaujinama: viršyta talpa. Ištrinkite nereikalingus albumus ar dokumentus.' };
  if (b.nepublikuota) return { lygis: 'klaida', tekstas: `Svetainė neatnaujinama: ${b.nepublikuota}.` };
  const reikia = [
    b.talpa === 'baigiasi' && 'baigiasi vieta',
    b.talpa === 'mazeja' && 'mažėja vietos',
    b.domenas === 'klaida' && 'baigiasi arba jau baigėsi domeno galiojimas',
    b.domenas === 'demesio' && 'artėja domeno pratęsimas',
    b.grafikas !== 'gerai' && 'nepavyko atliekų grafiko patikra',
    b.savaitinisIsjungtas && 'išjungtas savaitinis darbas',
    b.priminimaiNeveikia && 'neveikia priminimai el. paštu',
  ].filter(Boolean);
  if (reikia.length) return { lygis: b.domenas === 'klaida' ? 'klaida' : 'demesio', tekstas: `Reikia dėmesio: ${reikia.join(', ')}.` };
  if (b.nezinoma) return { lygis: 'gerai', tekstas: 'Trūkumų nematyti, tik nepavyko patikrinti, ar publikuotas paskutinis išsaugojimas.' };
  return { lygis: 'gerai', tekstas: 'Viskas gerai.' };
}

/* Savaitinio darbo įspėjimai ------------------------------------------------------ */

/** Dėl ko savaitinis darbas pažymimas nepavykusiu ir bendrija gauna laišką. */
export function savaitiniaiIspejimai({ busena, darboTrukme, siandien }: { busena: Busena; darboTrukme: number; siandien: Iso }): string[] {
  const { dydziai: d, riba } = busena;
  const dom = domenas(busena.domenas_iki, siandien);
  return [
    ...(d.is_viso / riba >= BAIGIASI
      ? [`Vieta baigiasi: užimta ${mb(d.is_viso)} iš ${mb(riba)} (${procentai(d.is_viso, riba)} %). Ištrinkite senus albumus ar dokumentus per /admin.`] : []),
    ...(darboTrukme > LAIKO_RIBA * 30
      ? [`Svetainės kūrimas užtruko ${Math.round(darboTrukme / 60)} min., o jam leista ${LAIKO_RIBA} min. Kol ši riba nepasiekta, svetainė atnaujinama; svetainę prižiūrintis žmogus turėtų ją padidinti (deploy.yml).`] : []),
    ...(dom.lygis === 'klaida' ? [dom.tekstas] : []),
  ];
}

/* Įkėlimo kontrolė ---------------------------------------------------------------- */

export interface NaujasFailas { baitai: number; tipas: string }

/** Kiek vietos svetainėje maždaug užims nauji įrašo failai. */
export const poreikis = (failai: readonly NaujasFailas[]): number => Math.round(failai.reduce((viso, { baitai, tipas }) =>
  viso + baitai * (tipas.startsWith('image/') && tipas !== 'image/svg+xml' ? NUOTRAUKOS_KOEFICIENTAS : 1), 0));

/** Atsisakymo išsaugoti tekstas arba undefined, jei telpa. `laukia` – šiame lange jau išsaugota, bet dar nepublikuota. */
export function netelpa({ dydziai, riba }: Pick<Busena, 'dydziai' | 'riba'>, reikia: number, laukia = 0): string | undefined {
  const uzimta = dydziai.is_viso + laukia;
  if (!reikia || uzimta + reikia <= riba) return undefined;
  // Telefone CMS pranešimui skiria siaurą stulpelį, todėl sakiniai trumpi
  return `Neišsaugota – trūksta vietos. Laisva ${mb(Math.max(0, riba - uzimta))}, reikia apie ${mb(reikia)}. `
    + 'Kelkite mažiau nuotraukų arba ištrinkite senus albumus ar dokumentus ir palaukite kelias minutes.';
}
