/* Pasiima atliekų išvežimo grafiką iš VšĮ „Gargždų švara“ puslapio ir atnaujina
   src/content/atlieku-grafikai/<metai>.yml.

   Paleidimas:  npm run grafikas
   Visada baigia sėkmingai (išėjimo kodas 0): dėl neveikiančio svetimo puslapio
   svetainės publikavimas neturi sustoti. Taisyklės – CLAUDE.md, skyrius „Atliekų grafikas“. */
import { appendFile, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { MENESIU_RAKTAI, arData, siandienLietuvoje } from '../src/lib/datos.ts';
import { metuDatos } from '../src/lib/atliekos.ts';

const ADRESAS = 'https://www.gargzdusvara.eu/ajax.php';
const LAUKIMO_RIBA = 20_000;
const PAUZE = 1_000;
const PAKARTOJIMAI = 2;

const miegoti = (ms) => new Promise((r) => setTimeout(r, ms));

/** Patikrina šaltinio atsakymą ir grąžina rikiuotas datas; netinkamam – meta klaidą. */
export function skaitytiAtsakyma(atsakymas) {
  if (atsakymas?.status !== true) throw new Error('šaltinis nerado tokios vietovės ar rūšies (status: false)');
  const { min, max, dates } = atsakymas.return ?? {};
  const datos = Object.keys(dates ?? {}).sort();
  if (!datos.length) throw new Error('šaltinis negrąžino nė vienos datos');
  if (!arData(String(min)) || !arData(String(max))) throw new Error('atsakyme nėra teisingų min ir max datų');
  const netinkamos = datos.filter((d) => !arData(d) || d < min || d > max);
  if (netinkamos.length) throw new Error(`netinkamos datos: ${netinkamos.slice(0, 3).join(', ')}`);
  return datos;
}

/** Viena užklausa vienai rūšiai, nepavykus – iki 2 pakartojimų. */
export async function gautiDatas(tipas, vietove, { fetch: siusti = fetch, pauze = PAUZE } = {}) {
  let klaida;
  for (let bandymas = 0; bandymas <= PAKARTOJIMAI; bandymas++) {
    if (bandymas) await miegoti(pauze * 2);
    let atsakymas;
    try {
      const r = await siusti(ADRESAS, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'sbsernai.lt atlieku grafiko atnaujinimas',
        },
        body: new URLSearchParams({ action: 'getDataAll', module: 'Atliekos', lang: 'lt', location: vietove, type: tipas }).toString(),
        signal: AbortSignal.timeout(LAUKIMO_RIBA),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      atsakymas = JSON.parse(await r.text());
    } catch (e) {
      klaida = e;
      continue;
    }
    // Suprantamas, bet netinkamas atsakymas pakartojus nepasikeis – nebekartojama
    return skaitytiAtsakyma(atsakymas);
  }
  throw new Error(`užklausa nepavyko: ${klaida?.message ?? klaida}`);
}

const metuKiekis = (datos, metai) => datos.filter((d) => d.startsWith(`${metai}-`));

/** Pritaiko gautas datas turimiems metų failams.
    `failai` – { 2026: { metai, menesiai, … } }, `gauta` – { rusiesId: datos | null }.
    Grąžina tik pasikeitusius failus. */
export function pritaikyti({ failai, gauta, rusys, siandien }) {
  const einamieji = Number(siandien.slice(0, 4));
  const ispejimai = [];
  const pakeitimai = [];
  const nauji = {};

  const metai = new Set();
  for (const datos of Object.values(gauta)) for (const d of datos ?? []) metai.add(Number(d.slice(0, 4)));
  for (const m of Object.keys(failai).map(Number)) if (m >= einamieji) metai.add(m);

  for (const m of [...metai].sort()) {
    const senas = failai[m];
    const turimos = metuDatos(m, senas?.menesiai ?? {}, rusys);
    const busimos = structuredClone(turimos);
    for (const { id, pavadinimas } of rusys) {
      if (!gauta[id]) continue; // klaida jau užrašyta, turimi duomenys paliekami
      const naujos = metuKiekis(gauta[id], m);
      const buvo = turimos[id].length;
      if (m < einamieji) {
        // Praėję metai – archyvas: šaltinis senas datas gali pamažu išmesti
        if (naujos.length < buvo || !naujos.length) continue;
      } else if (naujos.length * 2 < buvo) {
        ispejimai.push(`${pavadinimas}, ${m} m.: šaltinis grąžino ${naujos.length} datų, o turėta ${buvo} – palikti turimi duomenys`);
        continue;
      }
      if (naujos.join() !== turimos[id].join()) {
        pakeitimai.push(`${pavadinimas}, ${m} m.: ${buvo} → ${naujos.length} datų`);
        busimos[id] = naujos;
      }
    }
    if (JSON.stringify(busimos) === JSON.stringify(turimos)) continue;
    nauji[m] = {
      metai: m,
      menesiai: Object.fromEntries(MENESIU_RAKTAI.map((raktas, i) => [
        raktas,
        Object.fromEntries(rusys.map(({ id }) => [
          id,
          busimos[id].filter((d) => Number(d.slice(5, 7)) === i + 1).map((d) => Number(d.slice(8))).join(', '),
        ])),
      ])),
      atnaujinta: siandien,
      saltinis: 'automatinis',
    };
  }
  return { nauji, pakeitimai, ispejimai };
}

/** Visas darbas: nustatymai → užklausos → failai. */
export async function atnaujinti({ katalogas, siandien = siandienLietuvoje(), fetch: siusti, pauze = PAUZE }) {
  const skaityti = async (f) => YAML.parse(await readFile(path.join(katalogas, f), 'utf8'));
  const nustatymai = await skaityti('data/atliekos.yml');
  if (nustatymai?.automatinis_atnaujinimas === false) {
    return { isjungta: true, pakeitimai: [], ispejimai: [], failai: [] };
  }
  const vietove = String(nustatymai?.vietove ?? '').trim();
  const rusys = (await skaityti('data/atlieku-rusys.yml')).rusys;

  const ispejimai = [];
  const gauta = {};
  for (const [i, { id, saltinio_tipas, pavadinimas }] of rusys.entries()) {
    if (i) await miegoti(pauze);
    try {
      gauta[id] = await gautiDatas(saltinio_tipas, vietove, { fetch: siusti, pauze });
    } catch (e) {
      gauta[id] = null;
      ispejimai.push(`${pavadinimas}: ${e.message} – palikti turimi duomenys`);
    }
  }

  const grafikai = path.join(katalogas, 'content/atlieku-grafikai');
  const failai = {};
  for (const f of await readdir(grafikai)) {
    const m = /^(\d{4})\.yml$/.exec(f);
    if (m) failai[m[1]] = await skaityti(`content/atlieku-grafikai/${f}`);
  }
  const r = pritaikyti({ failai, gauta, rusys, siandien });
  for (const [m, turinys] of Object.entries(r.nauji)) {
    await writeFile(path.join(grafikai, `${m}.yml`), YAML.stringify(turinys), 'utf8');
  }
  return { isjungta: false, pakeitimai: r.pakeitimai, ispejimai: [...ispejimai, ...r.ispejimai], failai: Object.keys(r.nauji) };
}

async function pagrindinis() {
  const eilutes = ['## Atliekų grafikas iš gargzdusvara.eu', ''];
  try {
    const r = await atnaujinti({ katalogas: path.resolve(process.env.SB_TURINYS ?? 'src') });
    if (r.isjungta) eilutes.push('Automatinis atnaujinimas išjungtas nustatymuose – nieko nedaryta.');
    else if (r.pakeitimai.length) eilutes.push('Pakeista:', ...r.pakeitimai.map((x) => `- ${x}`));
    else eilutes.push('Pakeitimų nėra.');
    if (r.ispejimai.length) eilutes.push('', 'Įspėjimai:', ...r.ispejimai.map((x) => `- ${x}`));
    for (const x of r.ispejimai) console.log(`::warning title=Atliekų grafikas::${x}`);
  } catch (e) {
    eilutes.push(`Nepavyko: ${e.message}`);
    console.log(`::warning title=Atliekų grafikas::${e.message}`);
  }
  console.log(eilutes.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${eilutes.join('\n')}\n`).catch(() => {});
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await pagrindinis();
