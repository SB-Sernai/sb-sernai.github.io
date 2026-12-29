/* Priminimas el. paštu išvežimo išvakarėse. Jei rytoj išvežamos atliekos, priminimų įraše („Issue“ su žyma
   „priminimas“) parašo komentarą, kuriame paminėtas repozitorijos savininkas, o „GitHub“ jį išsiunčia laišku.
   Vykdo priminimas.yml kasdien; taisyklės – CLAUDE.md, skyrius „Priminimas el. paštu“.

   Vietoje nieko nesiunčia, tik parodo, ką parašytų:
     npm run priminimas
     SIANDIEN=2026-12-30 npm run priminimas

   Rašo tik su --siusti. Aplinkos kintamieji (GITHUB_… nustato „Actions“):
     GH_TOKEN   darbo raktas
     BANDYMAS   ne | tik parodyti | bandymo laiškas */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SIANDIEN } from '../src/lib/aplinka.ts';
import { priminimoDuomenys } from '../src/lib/duomenys.ts';
import { APRASAS, PAVADINIMAS, ZYMA, datosZyma, priminimas } from '../src/lib/priminimas.ts';

/* Ne REST: jo sąraše ką tik sukurtas įrašas atsiranda tik po kelių sekundžių, ir greitai paleidus antrą kartą būtų
   sukurtas dar vienas */
const IRASAS = `query($savininkas: String!, $vardas: String!, $zyma: String!) {
  repository(owner: $savininkas, name: $vardas) {
    issues(labels: [$zyma], states: OPEN, first: 1, orderBy: { field: CREATED_AT, direction: ASC }) {
      nodes { number locked comments(last: 50) { nodes { body url } } }
    }
  }
}`;

/** Parašo komentarą; įrašo dar nesant, jį sukuria. Jei tos dienos priminimas jau yra, antro nerašo.
    @param {(metodas: string, kelias: string, turinys?: object) => Promise<any>} api
    @param {{ repozitorija: string, gavejas: string, tekstas: string, data: string }} ka
    @returns {Promise<{ nuoroda: string, jauBuvo: boolean }>} */
export async function parasyti(api, { repozitorija, gavejas, tekstas, data }) {
  const [savininkas, vardas] = repozitorija.split('/');
  const irasai = `/repos/${repozitorija}/issues`;
  const { data: rasta, errors } = await api('POST', '/graphql', { query: IRASAS, variables: { savininkas, vardas, zyma: ZYMA } });
  if (errors?.length) throw new Error(`„GitHub“ API: ${errors[0].message}`);

  const esamas = rasta.repository.issues.nodes[0];
  const jau = esamas?.comments.nodes.find((k) => k.body.includes(datosZyma(data)));
  // Bandymo tekste datos žymos nėra: jis rašomas visada
  if (jau && tekstas.includes(datosZyma(data))) return { nuoroda: jau.url, jauBuvo: true };

  const irasas = esamas ?? await api('POST', irasai, { title: PAVADINIMAS, body: APRASAS, labels: [ZYMA], assignees: [gavejas] });
  // Be žymos kitą kartą įrašas nebūtų rastas ir kaskart būtų kuriamas naujas
  if (!esamas && !irasas.labels.some((z) => z.name === ZYMA)) throw new Error(`įrašas nr. ${irasas.number} sukurtas be žymos „${ZYMA}“ – uždėkite ją ranka`);
  const { html_url: nuoroda } = await api('POST', `${irasai}/${irasas.number}/comments`, { body: tekstas });
  // Kad pašaliniai negalėtų rašyti: kiekvienas komentaras virstų laišku valdybai. Darbo raktas gali rašyti ir užrakintame
  if (!irasas.locked) await api('PUT', `${irasai}/${irasas.number}/lock`);
  return { nuoroda, jauBuvo: false };
}

const github = async (metodas, kelias, turinys) => {
  const { GITHUB_API_URL = 'https://api.github.com', GH_TOKEN } = process.env;
  const r = await fetch(`${GITHUB_API_URL}${kelias}`, {
    method: metodas,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${GH_TOKEN}`, 'Content-Type': 'application/json' },
    ...(turinys ? { body: JSON.stringify(turinys) } : {}),
    signal: AbortSignal.timeout(20_000),
  });
  const tekstas = await r.text();
  if (!r.ok) throw new Error(`„GitHub“ API ${metodas} ${kelias}: ${r.status} ${tekstas.slice(0, 300)}`);
  return tekstas ? JSON.parse(tekstas) : null;
};

const citata = (t) => t.split('\n').map((e) => `> ${e}`).join('\n');
// „Actions“ komandoje eilutės pabaiga ir procento ženklas turi būti užkoduoti
const koduoti = (t) => t.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

async function pagrindinis() {
  const { BANDYMAS, GITHUB_ACTIONS, GITHUB_REPOSITORY = 'savininkas/repozitorija', GITHUB_STEP_SUMMARY } = process.env;
  const [gavejas] = GITHUB_REPOSITORY.split('/');
  const pranesti = (t) => {
    console.log(t);
    if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `## Priminimas apie atliekų išvežimą\n\n${t}\n`);
  };
  try {
    const p = priminimas(priminimoDuomenys(), { siandien: SIANDIEN, gavejas, bandymas: BANDYMAS === 'bandymo laiškas' });
    if ('kodel' in p) return pranesti(`Priminimas nerašomas. ${p.kodel}`);
    if (!process.argv.includes('--siusti') || BANDYMAS === 'tik parodyti') return pranesti(`Niekas nesiunčiama, tik parodoma. Būtų parašyta:\n\n${citata(p.tekstas)}`);
    const { nuoroda, jauBuvo } = await parasyti(github, { repozitorija: GITHUB_REPOSITORY, gavejas, ...p });
    pranesti(jauBuvo ? `Priminimas nerašomas: apie šį išvežimą jau priminta – ${nuoroda}` : `Parašyta: ${nuoroda}\n\n${citata(p.tekstas)}`);
  } catch (e) {
    pranesti(`**Nepavyko.** ${e.message}\n\nPaleidus darbą dar kartą, dviejų vienodų priminimų nebus: jau parašytas nekartojamas.`);
    if (GITHUB_ACTIONS) console.log(`::error title=Priminimas apie atliekų išvežimą nepavyko::${koduoti(e.message)}`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await pagrindinis();
