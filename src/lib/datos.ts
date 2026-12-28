/* Datų logika. Visur dirbama su ISO datos tekstu „2026-07-27“ (be laiko ir laiko juostos),
   todėl skaičiavimai nepriklauso nuo serverio ar lankytojo laiko juostos.
   Failas naudojamas ir kūrimo metu, ir naršyklėje. */

export type Iso = string;

export const LAIKO_JUOSTA = 'Europe/Vilnius';

/** Dienų raktai duomenų failuose (0 = pirmadienis). */
export const DIENU_RAKTAI = [
  'pirmadienis', 'antradienis', 'treciadienis', 'ketvirtadienis',
  'penktadienis', 'sestadienis', 'sekmadienis',
] as const;
export const DIENOS = [
  'pirmadienis', 'antradienis', 'trečiadienis', 'ketvirtadienis',
  'penktadienis', 'šeštadienis', 'sekmadienis',
] as const;
/** Kada? – „pirmadienį“. */
export const DIENOS_KADA = [
  'pirmadienį', 'antradienį', 'trečiadienį', 'ketvirtadienį',
  'penktadienį', 'šeštadienį', 'sekmadienį',
] as const;

/** Mėnesių raktai duomenų failuose (0 = sausis). */
export const MENESIU_RAKTAI = [
  'sausis', 'vasaris', 'kovas', 'balandis', 'geguze', 'birzelis',
  'liepa', 'rugpjutis', 'rugsejis', 'spalis', 'lapkritis', 'gruodis',
] as const;
export const MENESIAI = [
  'sausis', 'vasaris', 'kovas', 'balandis', 'gegužė', 'birželis',
  'liepa', 'rugpjūtis', 'rugsėjis', 'spalis', 'lapkritis', 'gruodis',
] as const;
/** Ko? – „rugsėjo“. */
export const MENESIAI_KO = [
  'sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio',
  'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio',
] as const;
export const MENESIAI_TRUMPI = [
  'saus.', 'vas.', 'kov.', 'bal.', 'geg.', 'birž.',
  'liep.', 'rugp.', 'rugs.', 'spal.', 'lapkr.', 'gruod.',
] as const;

const PARA = 86_400_000;
const du = (n: number): string => String(n).padStart(2, '0');

/** Šiandienos data Lietuvoje. */
export function siandienLietuvoje(dabar: Date = new Date()): Iso {
  const dalys = new Intl.DateTimeFormat('en-US', {
    timeZone: LAIKO_JUOSTA, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(dabar);
  const dalis = (tipas: string): string => dalys.find((d) => d.type === tipas)?.value ?? '';
  return `${dalis('year')}-${dalis('month')}-${dalis('day')}`;
}

/** Ar tekstas yra tikra data (2026-02-30 – ne). */
export function arData(tekstas: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tekstas);
  if (!m) return false;
  const [y, men, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return men >= 1 && men <= 12 && d >= 1 && d <= dienuMenesyje(y, men);
}

export function dienuMenesyje(metai: number, menuo: number): number {
  return new Date(Date.UTC(metai, menuo, 0)).getUTCDate();
}

export function isoData(metai: number, menuo: number, diena: number): Iso {
  return `${metai}-${du(menuo)}-${du(diena)}`;
}

export function dalys(iso: Iso): { metai: number; menuo: number; diena: number } {
  const [metai = 0, menuo = 1, diena = 1] = iso.split('-').map(Number);
  return { metai, menuo, diena };
}

export function pridetiDienu(iso: Iso, dienu: number): Iso {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + dienu * PARA).toISOString().slice(0, 10);
}

/** Savaitės diena: 0 = pirmadienis … 6 = sekmadienis. */
export function savaitesDiena(iso: Iso): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function pirmadienis(iso: Iso): Iso {
  return pridetiDienu(iso, -savaitesDiena(iso));
}

const men = <T,>(sarasas: readonly T[], iso: Iso): T => sarasas[dalys(iso).menuo - 1] as T;

/** „2026 m. rugsėjo 14 d.“ */
export function ilgaData(iso: Iso): string {
  const { metai, diena } = dalys(iso);
  return `${metai}\u00a0m. ${men(MENESIAI_KO, iso)} ${diena}\u00a0d.`;
}

/** „rugsėjo 14 d.“ */
export function menesioDiena(iso: Iso): string {
  return `${men(MENESIAI_KO, iso)} ${dalys(iso).diena}\u00a0d.`;
}

/** „2026 m. rugsėjis“ */
export function metaiMenuo(iso: Iso): string {
  return `${dalys(iso).metai}\u00a0m. ${men(MENESIAI, iso)}`;
}

/** „rugs.“ */
export function trumpasMenuo(iso: Iso): string {
  return men(MENESIAI_TRUMPI, iso);
}

/** „pirmadienis“ */
export function dienosVardas(iso: Iso): string {
  return DIENOS[savaitesDiena(iso)] as string;
}

/** „pirmadienį“ */
export function dienaKada(iso: Iso): string {
  return DIENOS_KADA[savaitesDiena(iso)] as string;
}

export function didzioji(tekstas: string): string {
  return tekstas.charAt(0).toLocaleUpperCase('lt') + tekstas.slice(1);
}
