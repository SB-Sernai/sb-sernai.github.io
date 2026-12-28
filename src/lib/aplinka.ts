/* Kūrimo aplinka: turinio katalogas, šiandienos data, įspėjimai.
   Aplinkos kintamieji skirti tik bandymams:
     SIANDIEN=2026-07-27   apsimeta, kad šiandien yra nurodyta diena
     SEZONAS=taip|ne       perrašo „Laistymo sezonas vyksta“
     SB_TURINYS=katalogas  naudoja kitą turinį (tests/turinys) */
import path from 'node:path';
import { arData, siandienLietuvoje, type Iso } from './datos.ts';

export const TURINYS = path.resolve(process.env.SB_TURINYS ?? 'src');
export const VIESAS = path.resolve(process.env.SB_VIESAS ?? 'public');

const nurodyta = process.env.SIANDIEN ?? '';
export const DATA_FIKSUOTA = arData(nurodyta);
export const SIANDIEN: Iso = DATA_FIKSUOTA ? nurodyta : siandienLietuvoje();
export const SEZONAS = process.env.SEZONAS;

const jauIspeta = new Set<string>();
/** Įspėjimas kūrimo žurnale; „GitHub Actions“ jį parodo ir darbo santraukoje. */
export function ispeti(zinute: string): void {
  if (jauIspeta.has(zinute)) return;
  jauIspeta.add(zinute);
  console.warn(process.env.GITHUB_ACTIONS ? `::warning title=Turinys::${zinute}` : `[turinys] ${zinute}`);
}
