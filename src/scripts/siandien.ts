/* Kuri diena rodoma puslapyje: lankytojo šiandiena arba, kai kūrimo data užfiksuota (SB_DATA – patikroms ir
   ekrano nuotraukoms), ta pati diena, kuriai puslapis sukurtas. Naudoja diena.ts ir svetaine.ts. */
import { arData, siandienLietuvoje, type Iso } from '../lib/datos.ts';

/** Kūrimo režime (npm run dev) dieną ir sezoną galima pakeisti adresu: /?diena=2026-07-27&sezonas=taip */
export const bandymas = (vardas: string): string =>
  (import.meta.env.DEV ? new URLSearchParams(location.search).get(vardas) ?? '' : '');

export function rodomaDiena(): Iso {
  const diena = bandymas('diena');
  if (arData(diena)) return diena;
  const { dataset } = document.documentElement;
  return 'fiksuota' in dataset ? (dataset['diena'] ?? '') : siandienLietuvoje();
}
