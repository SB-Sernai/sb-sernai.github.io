/* Švenčių dienos pagal Darbo kodekso 123 straipsnio 1 dalį – 16 dienų per metus. Pavadinimai sutrumpinti,
   kad tilptų savaitės lentos langelyje. Pasikeitus įstatymui, taisoma tik čia.
   https://e-seimas.lrs.lt/portal/legalAct/lt/TAD/10c6bfd07bd511e6a0f68fd135e6f40c/asr */
import { isoData, pridetiDienu, savaitesDiena, type Iso } from './datos.ts';

/** Velykų sekmadienis pagal vakarietiškąją tradiciją (Grigaliaus kalendoriaus Meeus–Jones–Butcher algoritmas). */
export function velykos(metai: number): Iso {
  const a = metai % 19;
  const b = Math.floor(metai / 100);
  const c = metai % 100;
  const d = Math.floor(b / 4);
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return isoData(metai, Math.floor(n / 31), (n % 31) + 1);
}

function pirmasSekmadienis(metai: number, menuo: number): Iso {
  const pirma = isoData(metai, menuo, 1);
  return pridetiDienu(pirma, 6 - savaitesDiena(pirma));
}

/** Kintamos datos skaičiuojamos kiekvieniems metams, pastovios nurodomos „mėnuo-diena“. */
const SVENTES: readonly (readonly [data: string | ((metai: number) => Iso), pavadinimas: string])[] = [
  ['01-01', 'Naujieji metai'],
  ['02-16', 'Valstybės atkūrimo diena'],
  // Vienintelis žodis, planšetėje gulsčiai netelpantis į langelį, todėl nurodyta, kur jį kelti
  ['03-11', 'Nepriklau\u00adso\u00admybės atkūrimo diena'],
  [velykos, 'Velykos'],
  [(m) => pridetiDienu(velykos(m), 1), 'Antroji Velykų diena'],
  ['05-01', 'Tarptautinė darbo diena'],
  [(m) => pirmasSekmadienis(m, 5), 'Motinos diena'],
  [(m) => pirmasSekmadienis(m, 6), 'Tėvo diena'],
  ['06-24', 'Rasos ir Joninės'],
  ['07-06', 'Valstybės diena'],
  ['08-15', 'Žolinė'],
  ['11-01', 'Visų Šventųjų diena'],
  ['11-02', 'Vėlinės'],
  ['12-24', 'Kūčios'],
  ['12-25', 'Kalėdos'],
  ['12-26', 'Antroji Kalėdų diena'],
];

/** Tos dienos švenčių pavadinimai; dažniausiai nė vieno, o gegužės 1-ąją gali būti ir du. */
export function sventes(data: Iso): string[] {
  const metai = Number(data.slice(0, 4));
  return SVENTES.filter(([kada]) => (typeof kada === 'string' ? `${metai}-${kada}` : kada(metai)) === data)
    .map(([, pavadinimas]) => pavadinimas);
}
