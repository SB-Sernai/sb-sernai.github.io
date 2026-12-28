/* Savaitės lenta ir du svarbiausi faktai. Tas pats kodas piešia lentą ir kūrimo metu,
   ir naršyklėje (jei nuo kūrimo pasikeitė data), todėl vaizdas visada sutampa. */
import {
  DIENOS, MENESIAI_KO, dalys, didzioji, dienaKada, dienosVardas, menesioDiena, pirmadienis,
  pridetiDienu, savaitesDiena, type Iso,
} from './datos.ts';
import { artimiausioSakinys, isvezimai, type IsvezimoDatos, type Rusis } from './atliekos.ts';
import { html, tarpai } from './tekstas.ts';

export interface Vanduo {
  sezonas: boolean;
  pastaba: string;
  /** Septyni laikai nuo pirmadienio; tuščias – tą dieną netiekiama. */
  dienos: string[];
}

export interface LentosRenginys {
  data: Iso;
  pavadinimas: string;
  nuoroda: string;
  laikas?: string | undefined;
  vieta?: string | undefined;
}

export interface LentosDuomenys {
  rusys: Pick<Rusis, 'id' | 'zymoje'>[];
  datos: IsvezimoDatos;
  vanduo: Vanduo;
  renginiai: LentosRenginys[];
}

export interface Diena {
  data: Iso;
  vardas: string;
  numeris: number;
  siandien: boolean;
  praejusi: boolean;
  /** Mėnesio pavadinimas – pirmoje dienoje ir prasidėjus naujam mėnesiui. */
  menuo: string | null;
  /** null – ne sezonas; tuščias tekstas – tą dieną netiekiama. */
  vanduo: string | null;
  atliekos: Pick<Rusis, 'id' | 'zymoje'>[];
  renginiai: LentosRenginys[];
}

export const SEZONAS_BAIGTAS = 'Laistymo sezonas baigtas';

export function savaite(d: LentosDuomenys, siandien: Iso): { dienos: Diena[]; rami: boolean } {
  const pradzia = pirmadienis(siandien);
  const dienos = DIENOS.map((vardas, i): Diena => {
    const data = pridetiDienu(pradzia, i);
    const { menuo, diena } = dalys(data);
    return {
      data,
      vardas,
      numeris: diena,
      siandien: data === siandien,
      praejusi: data < siandien,
      menuo: i === 0 || diena === 1 ? (MENESIAI_KO[menuo - 1] as string) : null,
      vanduo: d.vanduo.sezonas ? (d.vanduo.dienos[i] ?? '') : null,
      atliekos: isvezimai(d.datos, d.rusys, data),
      renginiai: d.renginiai.filter((r) => r.data === data),
    };
  });
  const rami = dienos.every((x) => x.vanduo === null && !x.atliekos.length && !x.renginiai.length);
  return { dienos, rami };
}

/** „Pirmadienis, liepos 27 d.“ */
export function siandienosTekstas(siandien: Iso): string {
  return `${didzioji(dienosVardas(siandien))}, ${menesioDiena(siandien)}`;
}

export function vanduoSiandien(v: Vanduo, siandien: Iso): string {
  if (!v.sezonas) return tarpai(v.pastaba || SEZONAS_BAIGTAS);
  return v.dienos[savaitesDiena(siandien)] || 'Šiandien netiekiamas';
}

/** Tvarkaraščių puslapio būsenos juostelė. */
export function vandensBusena(v: Vanduo, siandien: Iso): { etikete: string; reiksme: string } {
  const etikete = `Šiandien, ${dienaKada(siandien)}`;
  if (!v.sezonas) return { etikete, reiksme: tarpai(v.pastaba || SEZONAS_BAIGTAS) };
  const laikas = v.dienos[savaitesDiena(siandien)];
  return { etikete, reiksme: laikas ? `Vanduo tiekiamas ${laikas}` : 'Vanduo netiekiamas' };
}

export const isvezimoSakinys = (d: LentosDuomenys, siandien: Iso): string =>
  artimiausioSakinys(d.datos, d.rusys, siandien);

function dienosHtml(d: Diena): string {
  const klases = ['day', d.siandien && 'is-today', d.praejusi && 'is-past'].filter(Boolean).join(' ');
  const zyma = d.siandien ? '<span class="day__flag">Šiandien</span>'
    : d.menuo ? `<span class="day__month">${d.menuo} mėn.</span>` : '';
  const irasai: string[] = [];
  if (d.vanduo !== null) {
    irasai.push(`<li class="chip ${d.vanduo ? 'chip--water' : 'chip--nowater'}"><i class="chip__dot" aria-hidden="true"></i>`
      + `<span class="chip__text"><span>Vanduo</span> <span class="chip__value">${html(d.vanduo || 'netiekiamas')}</span></span></li>`);
  }
  for (const r of d.atliekos) {
    irasai.push(`<li class="chip chip--waste"><i class="chip__dot kind-dot" data-rusis="${html(r.id)}" aria-hidden="true"></i>${html(r.zymoje)}</li>`);
  }
  for (const r of d.renginiai) {
    const kada = [r.laikas, r.vieta].filter((x): x is string => Boolean(x)).join(', ');
    irasai.push(`<li class="chip chip--event"><a href="${html(r.nuoroda)}">${html(r.pavadinimas)}</a>${kada ? `<small>${html(kada)}</small>` : ''}</li>`);
  }
  if (!irasai.length) irasai.push('<li class="day__empty">Nieko nenumatyta</li>');
  return `<li class="${klases}"${d.siandien ? ' aria-current="date"' : ''}><div class="day__head">`
    + `<span class="day__name">${d.vardas}</span> <span class="day__num">${d.numeris}</span> ${zyma}</div>`
    + `<ul class="day__items">${irasai.join('')}</ul></li>`;
}

export function savaitesHtml(dienos: readonly Diena[]): string {
  return dienos.map(dienosHtml).join('');
}
