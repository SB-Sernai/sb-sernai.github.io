/* Priminimas el. paštu išvežimo išvakarėse: ar šiandien jį rašyti ir ką. Laišką išsiunčia pats „GitHub“, kai
   scripts/priminimas.mjs priminimų įraše („Issue“) parašo komentarą, – todėl čia yra ir to įrašo tekstai. */
import { SVETAINE } from './adresas.ts';
import { artimiausias, isvezimai, sujungti, type IsvezimoDatos, type Rusis } from './atliekos.ts';
import { dalys, dienaKada, menesioDiena, pridetiDienu, type Iso } from './datos.ts';

/** Žyma („label“), pagal kurią randamas priminimų įrašas. */
export const ZYMA = 'priminimas';
/** Įrašo pavadinimas tampa laiško tema. */
export const PAVADINIMAS = 'Priminimas: rytoj išvežamos atliekos';
export const APRASAS = `Čia bendrijos svetainė ${new URL(SVETAINE).host} dieną prieš atliekų išvežimą parašo priminimą, o „GitHub“ jį išsiunčia bendrijos paštu. Rašyti čia nieko nereikia.

Išjungti priminimus: ${SVETAINE}/admin/ → „Atliekų grafiko nustatymai“ → „Siųsti priminimą el. paštu“.`;
const BANDYMAS = 'Bandymas – tai tik patikrinimas, nieko daryti nereikia.';

/** Nematoma komentaro dalis, iš kurios matyti, kad tos dienos išvežimas jau primintas. */
export const datosZyma = (data: Iso): string => `<!-- priminimas:${data} -->`;

export interface Duomenys {
  nustatymai: { priminimas: string; priminimas_el_pastu: boolean };
  rusys: readonly Pick<Rusis, 'id' | 'zymoje'>[];
  grafikai: readonly { metai: number; datos: IsvezimoDatos }[];
}

/** Komentaro tekstas ir išvežimo diena arba priežastis, kodėl šiandien rašyti nereikia. Bandant imamas artimiausias
    išvežimas, tarsi jis būtų rytoj; bandymas datos žymos neturi, todėl tikro priminimo neužkerta. */
export function priminimas(
  { nustatymai, rusys, grafikai }: Duomenys, { siandien, gavejas, bandymas = false }: { siandien: Iso; gavejas: string; bandymas?: boolean },
): { data: Iso; tekstas: string } | { kodel: string } {
  if (!nustatymai.priminimas_el_pastu) {
    return { kodel: 'Priminimai el. paštu išjungti: „Atliekų grafiko nustatymai“ → „Siųsti priminimą el. paštu“.' };
  }
  const datos = sujungti(grafikai.map((g) => g.datos));
  const rytoj = pridetiDienu(siandien, 1);
  const data = bandymas ? artimiausias(datos, rusys, rytoj)?.data : rytoj;
  if (!data) return { kodel: 'Bandyti nėra su kuo: grafike nėra artimiausio išvežimo.' };

  const kada = `${dienaKada(data)}, ${menesioDiena(data)}`;
  const vezamos = isvezimai(datos, rusys, data);
  if (!vezamos.length) {
    const { metai } = dalys(data);
    const yraGrafikas = Object.values(datos).some((d) => d.some((x) => x.startsWith(`${metai}-`)));
    return { kodel: yraGrafikas ? `Rytoj, ${kada}, atliekos neišvežamos.` : `Svetainėje dar nėra ${metai} m. atliekų išvežimo grafiko.` };
  }
  return {
    data,
    tekstas: [
      bandymas && BANDYMAS,
      `**Rytoj, ${kada}, išvežama:**`,
      vezamos.map((r) => `- ${r.zymoje.toLocaleLowerCase('lt')}`).join('\n'),
      nustatymai.priminimas,
      `Visas grafikas: ${SVETAINE}/tvarkarasciai/`,
      `Priminimą automatiškai siunčia bendrijos svetainė. Gavėjas: @${gavejas}`,
      !bandymas && datosZyma(data),
    ].filter(Boolean).join('\n\n'),
  };
}
