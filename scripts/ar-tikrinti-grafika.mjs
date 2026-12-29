/* Nusprendžia, ar šį kartą kreiptis į gargzdusvara.eu. Vykdo deploy.yml prieš atliekų grafiko importą.

   Aplinkos kintamieji:
     GITHUB_EVENT_NAME  įvykis; naktinis.yml iškviestame darbe tai iškvietėjo įvykis
     PAKEISTA           taip | ne – ar tame siuntime pasikeitė src/data/atliekos.yml; tuščia – nežinoma */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const KADA = 'Tikrinama kartą per savaitę, pirmadienio naktį.';
const DABAR = 'Norint patikrinti iškart, administravimo lange yra laukas „Patikrinti grafiką dabar“.';

/** @param {{ ivykis: string, pakeista?: string }} aplinkybes
    @returns {{ tikrinti: boolean, priezastis: string }} */
export function arTikrinti({ ivykis, pakeista = '' }) {
  if (ivykis === 'schedule') return { tikrinti: true, priezastis: 'Savaitinė grafiko patikra (pirmadienio naktį).' };
  if (ivykis === 'push') {
    if (pakeista === 'taip') return { tikrinti: true, priezastis: 'Grafikas tikrinamas, nes išsaugoti „Atliekų grafiko nustatymai“.' };
    if (pakeista === 'ne') return { tikrinti: false, priezastis: `Grafikas netikrinamas, nes atliekų grafiko nustatymai nepasikeitė. ${KADA}` };
    return { tikrinti: false, priezastis: `Grafikas netikrinamas, nes nepavyko sužinoti, ar pasikeitė jo nustatymai. ${KADA} ${DABAR}` };
  }
  return { tikrinti: true, priezastis: 'Grafikas tikrinamas, nes darbas paleistas ranka.' };
}

function pagrindinis() {
  const { GITHUB_EVENT_NAME = '', PAKEISTA, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  const { tikrinti, priezastis } = arTikrinti({ ivykis: GITHUB_EVENT_NAME, pakeista: PAKEISTA });
  console.log(`${priezastis} (įvykis: ${GITHUB_EVENT_NAME})`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `tikrinti=${tikrinti ? 'taip' : 'ne'}\n`);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `## Atliekų grafikas\n\n${priezastis}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) pagrindinis();
