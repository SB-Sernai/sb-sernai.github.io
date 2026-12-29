/* Nusprendžia, ar šį kartą kreiptis į gargzdusvara.eu. Vykdo deploy.yml prieš atliekų grafiko importą.

   Aplinkos kintamieji:
     GITHUB_EVENT_NAME  įvykis; naktinis.yml iškviestame darbe tai iškvietėjo įvykis
     PLANAS             github.event.schedule – suveikusi naktinis.yml plano eilutė
     PAKEISTA           taip | ne – ar tame siuntime pasikeitė src/data/atliekos.yml; tuščia – nežinoma */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { savaitesDiena, siandienLietuvoje } from '../src/lib/datos.ts';

/** naktinis.yml plano eilutės (Lietuvos laiku). Ar jos sutampa su failu, tikrina testas. */
export const PLANAS_SU_PATIKRA = '10 0 * * 1';
export const PLANAS_BE_PATIKROS = '10 0 * * 0,2-6';

const KADA = 'Tikrinama kartą per savaitę, pirmadienio naktį.';
const DABAR = 'Norint patikrinti iškart, administravimo lange yra laukas „Patikrinti grafiką dabar“.';

/** @param {{ ivykis: string, planas?: string, pakeista?: string, siandien?: string }} aplinkybes
    @returns {{ tikrinti: boolean, priezastis: string }} */
export function arTikrinti({ ivykis, planas = '', pakeista = '', siandien = siandienLietuvoje() }) {
  if (ivykis === 'schedule') {
    // Lemia plano eilutė, o ne laikrodis: „GitHub“ planinį darbą gali pradėti gerokai vėliau.
    // Neatpažintai eilutei – savaitės diena, kad patikra tyliai nedingtų
    const pirmadienis = planas === PLANAS_SU_PATIKRA || (planas !== PLANAS_BE_PATIKROS && savaitesDiena(siandien) === 0);
    return pirmadienis
      ? { tikrinti: true, priezastis: 'Savaitinė grafiko patikra (pirmadienio naktį).' }
      : { tikrinti: false, priezastis: `Šiąnakt grafikas netikrinamas. ${KADA}` };
  }
  if (ivykis === 'push') {
    if (pakeista === 'taip') return { tikrinti: true, priezastis: 'Grafikas tikrinamas, nes išsaugoti „Atliekų grafiko nustatymai“.' };
    if (pakeista === 'ne') return { tikrinti: false, priezastis: `Grafikas netikrinamas, nes atliekų grafiko nustatymai nepasikeitė. ${KADA}` };
    return { tikrinti: false, priezastis: `Grafikas netikrinamas, nes nepavyko sužinoti, ar pasikeitė jo nustatymai. ${KADA} ${DABAR}` };
  }
  return { tikrinti: true, priezastis: 'Grafikas tikrinamas, nes darbas paleistas ranka.' };
}

function pagrindinis() {
  const { GITHUB_EVENT_NAME = '', PLANAS, PAKEISTA, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  const { tikrinti, priezastis } = arTikrinti({ ivykis: GITHUB_EVENT_NAME, planas: PLANAS, pakeista: PAKEISTA });
  console.log(`${priezastis} (įvykis: ${GITHUB_EVENT_NAME}, planas: ${PLANAS || '–'})`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `tikrinti=${tikrinti ? 'taip' : 'ne'}\n`);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `## Atliekų grafikas\n\n${priezastis}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) pagrindinis();
