/* Ar sukurta svetainė telpa. Vykdo deploy.yml iškart po kūrimo: viršijus ribą, darbas čia baigiasi klaida, ir ta
   versija nepublikuojama – lankytojams lieka ankstesnė. Tai atskiras žingsnis, o ne kūrimo dalis, kad nuotraukų
   podėlis jau būtų išsaugotas.

   Taip pat surašo, dėl ko savaitinį darbą po publikavimo pažymėti nepavykusiu (rezultatas `ispejimai`).

   Paleidimas: node scripts/talpa.mjs [katalogas]
   Aplinkos kintamieji:
     SB_TALPOS_RIBA     kita riba baitais – tik bandymui
     SB_DARBO_PRADZIA   kada prasidėjo „Actions“ darbas (sekundės nuo 1970 m.) */
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  BUKLES_PUSLAPIS, VIRSYTA_ANTRASTE, arPublikuoti, mb, pagalKategorijas, procentai, savaitiniaiIspejimai, virsytaPranesimas,
} from '../src/lib/bukle.ts';
import { siandienLietuvoje } from '../src/lib/datos.ts';
import { BUSENOS_FAILAS } from '../src/lib/talpa.ts';

const { GITHUB_ACTIONS, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY, SB_DARBO_PRADZIA, SB_TALPOS_RIBA } = process.env;
const bandymas = Number(SB_TALPOS_RIBA) > 0;
const busena = JSON.parse(readFileSync(path.join(process.argv[2] ?? 'dist', BUSENOS_FAILAS), 'utf8'));
if (bandymas) busena.riba = Number(SB_TALPOS_RIBA);
const { dydziai: d, riba } = busena;
const darboTrukme = Number(SB_DARBO_PRADZIA) > 0 ? Date.now() / 1000 - Number(SB_DARBO_PRADZIA) : busena.kurimo_trukme;

const santrauka = (t) => { if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${t}\n\n`); };
// „Actions“ komandoje eilutės pabaiga ir procento ženklas turi būti užkoduoti
const koduoti = (t) => t.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

if (arPublikuoti(d.is_viso, riba)) {
  const zinute = `Užimta ${mb(d.is_viso)} iš ${mb(riba)} (${procentai(d.is_viso, riba)} %): ${pagalKategorijas(d)}. Darbas iki šiol truko ${Math.round(darboTrukme)} s.`;
  console.log(zinute);
  santrauka(`## Svetainės talpa\n\n${zinute} [Svetainės būklė](${BUKLES_PUSLAPIS})`);
  const ispejimai = savaitiniaiIspejimai({ busena, darboTrukme, siandien: siandienLietuvoje() });
  if (GITHUB_OUTPUT && ispejimai.length) appendFileSync(GITHUB_OUTPUT, `ispejimai=${ispejimai.join(' ')}\n`);
} else {
  const zinute = virsytaPranesimas(d, riba);
  santrauka([
    '## Svetainė nepublikuota: viršyta talpa',
    ...(bandymas ? [`**Tai bandymas:** apsimesta, kad telpa tik ${mb(riba)}. Nieko daryti nereikia – kitas išsaugojimas svetainę publikuos kaip įprastai.`] : []),
    `Užimta **${mb(d.is_viso)}**, o telpa ${mb(riba)}. Lankytojai mato ankstesnę versiją.`,
    `| Kas užima vietą | Dydis |\n|---|---:|\n| Nuotraukos | ${mb(d.nuotraukos)} |\n| Dokumentai | ${mb(d.dokumentai)} |\n| Pati svetainė | ${mb(d.svetaine)} |\n| **Iš viso** | **${mb(d.is_viso)}** |`,
    '**Ką daryti.** Ištrinkite nereikalingus albumus ar dokumentus per <https://sbsernai.lt/admin/> – svetainė atsinaujins pati, nieko daugiau spausti nereikia.',
    `Kiek liko vietos: [Svetainės būklė](${BUKLES_PUSLAPIS})`,
  ].join('\n\n'));
  console.error(GITHUB_ACTIONS ? `::error title=${VIRSYTA_ANTRASTE}::${koduoti(`${bandymas ? 'Tai bandymas, riba sumažinta tyčia. ' : ''}${zinute}`)}` : zinute);
  process.exitCode = 1;
}
