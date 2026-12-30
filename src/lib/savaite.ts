/* Savaitės lenta ir du svarbiausi faktai. Lentą piešia lankytojo naršyklė (src/scripts/diena.ts), nes tik ji
   žino, kuri diena šiandien; kuriant puslapį įrašomi tik duomenys. */
import {
  MENESIAI_KO, dalys, didzioji, dienaKada, dienosVardas, menesioDiena, pridetiDienu, savaitesDiena, type Iso,
} from './datos.ts';
import { artimiausias, artimiausioSakinys, isvezimai, type IsvezimoDatos, type Rusis } from './atliekos.ts';
import { sventes } from './sventes.ts';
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
  /** Kurioms dienoms įrašytų duomenų pakanka (žr. galiojimas()). */
  galioja: { nuo: Iso; iki: Iso };
  rusys: Pick<Rusis, 'id' | 'zymoje'>[];
  datos: IsvezimoDatos;
  /** Ką padaryti išvežimo išvakarėse; tuščias – nerodoma. */
  priminimas: string;
  vanduo: Vanduo;
  renginiai: LentosRenginys[];
}

export interface Diena {
  data: Iso;
  vardas: string;
  numeris: number;
  siandien: boolean;
  /** Mėnesio pavadinimas – tik prasidėjus naujam mėnesiui: šiandienos mėnuo matomas datos eilutėje virš lentos. */
  menuo: string | null;
  /** Tos dienos švenčių pavadinimai. */
  sventes: string[];
  /** Sekmadienis arba šventė – dienos pavadinimas ir skaičius raudoni, kaip kalendoriuje. */
  raudona: boolean;
  /** null – ne sezonas; tuščias tekstas – tą dieną netiekiama. */
  vanduo: string | null;
  atliekos: Pick<Rusis, 'id' | 'zymoje'>[];
  renginiai: LentosRenginys[];
}

export const SEZONAS_BAIGTAS = 'Laistymo sezonas baigtas';

/** Lentoje – šiandiena ir šešios tolesnės dienos. */
const LENTOS_DIENU = 7;

/** Kiek dienų po kūrimo tikima, kad vėlesnio grafiko tikrai nėra. Svetainė perkuriama kas savaitę, o vieną
    planinį paleidimą „GitHub“ gali ir praleisti. */
const BE_GRAFIKO_DIENU = 14;

/** Kurią dieną atidarius puslapį užtenka `sukurta` dieną įrašytų duomenų: nuo savaitės prieš kūrimą (atsarga, jei
    lankytojo laikrodis vėluoja) iki paskutinio žinomo išvežimo. Tolesnėms lentos dienoms atskiros ribos nereikia:
    į puslapį įrašomi visi žinomi išvežimai ir renginiai nuo `nuo`, be pabaigos datos. */
export function galiojimas(sukurta: Iso, datos: IsvezimoDatos): LentosDuomenys['galioja'] {
  const iki = [pridetiDienu(sukurta, BE_GRAFIKO_DIENU), ...Object.values(datos).flat()].sort().at(-1) as Iso;
  return { nuo: pridetiDienu(sukurta, -7), iki };
}

/** Ar pagal įrašytus duomenis galima parodyti tos dienos lentą. */
export const pakanka = ({ galioja }: LentosDuomenys, siandien: Iso): boolean =>
  siandien >= galioja.nuo && siandien <= galioja.iki;

export function savaite(d: LentosDuomenys, siandien: Iso): { dienos: Diena[]; rami: boolean } {
  const dienos = Array.from({ length: LENTOS_DIENU }, (_, i): Diena => {
    const data = pridetiDienu(siandien, i);
    // Lenta prasideda bet kurią savaitės dieną, todėl vardas, vanduo ir spalva – pagal datą, ne pagal langelio vietą
    const savaites = savaitesDiena(data);
    const { menuo, diena } = dalys(data);
    const svente = sventes(data);
    return {
      data,
      vardas: dienosVardas(data),
      numeris: diena,
      siandien: i === 0,
      menuo: i > 0 && diena === 1 ? (MENESIAI_KO[menuo - 1] as string) : null,
      sventes: svente,
      raudona: savaites === 6 || svente.length > 0,
      vanduo: d.vanduo.sezonas ? (d.vanduo.dienos[savaites] ?? '') : null,
      atliekos: isvezimai(d.datos, d.rusys, data),
      renginiai: d.renginiai.filter((r) => r.data === data),
    };
  });
  // Šventė – nei išvežimas, nei renginys, todėl ramios savaitės nekeičia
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

/** Priminimas po artimiausio išvežimo sakiniu – tik kai išvežimas rytoj. */
export const isvezimoPriminimas = (d: LentosDuomenys, siandien: Iso): string =>
  (artimiausias(d.datos, d.rusys, siandien)?.data === pridetiDienu(siandien, 1) ? tarpai(d.priminimas) : '');

function dienosHtml(d: Diena): string {
  const klases = ['day', d.siandien && 'is-today', d.raudona && 'is-holiday'].filter(Boolean).join(' ');
  const zyma = d.siandien ? '<span class="day__flag">Šiandien</span>'
    : d.menuo ? `<span class="day__month">${d.menuo}<span class="day__month-word"> mėn.</span></span>` : '';
  const irasai = d.sventes.map((s) => `<li class="day__holiday">${html(s)}</li>`);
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
  return `<li class="${klases}"${d.siandien ? ' aria-current="date"' : ''}><div class="day__head">`
    + `<span class="day__name">${d.vardas}</span> <span class="day__num">${d.numeris}</span> ${zyma}</div>`
    + (irasai.length ? `<ul class="day__items">${irasai.join('')}</ul>` : '') + '</li>';
}

export function savaitesHtml(dienos: readonly Diena[]): string {
  return dienos.map(dienosHtml).join('');
}
