/* Pasiima atliekų išvežimo grafiką iš VšĮ „Gargždų švara“ puslapio ir atnaujina
   src/content/atlieku-grafikai/<metai>.yml.

   Paleidimas:  npm run grafikas
   Išėjimo kodas 1 – patikra nepavyko. Svetainės publikavimo tai nestabdo: deploy.yml ją vis tiek
   publikuoja su turimais duomenimis ir tik po to darbą pažymi nepavykusiu.
   Tikrinama kartą per savaitę; nepavykus nekartojama. Taisyklės – CLAUDE.md, skyrius „Atliekų grafikas“. */
import { appendFile, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { MENESIU_RAKTAI, arData, pridetiDienu, siandienLietuvoje } from '../src/lib/datos.ts';
import { metuDatos } from '../src/lib/atliekos.ts';

/** Kitas adresas – tik bandymams, kad nebūtų kreipiamasi į tikrą šaltinį. */
const ADRESAS = process.env.SB_GRAFIKO_ADRESAS || 'https://www.gargzdusvara.eu/ajax.php';
const LAUKIMO_RIBA = 20_000;
const PAUZE = 1_000;
const PAKARTOJIMAI = 2;
/** Patikros data be kitų pakeitimų įrašoma tik tada, kai įrašytoji senesnė nei tiek dienų. */
const ZYMOS_AMZIUS = 28;
const ZYMOS_FAILAS = 'data/atlieku-patikra.yml';

/** Nesulaukta suprantamo atsakymo: nėra ryšio, baigėsi laikas, HTTP klaida, ne JSON. */
class SaltinisNeveikia extends Error {}
/** Šaltinis atsakė, bet datų nėra. `rasta` – ar tokią vietovę ir rūšį jis apskritai žino. */
class DatuNera extends Error {
  constructor(zinute, rasta) {
    super(zinute);
    this.rasta = rasta;
  }
}

const miegoti = (ms) => new Promise((r) => setTimeout(r, ms));

/** Patikrina šaltinio atsakymą ir grąžina rikiuotas datas; netinkamam – meta klaidą. */
export function skaitytiAtsakyma(atsakymas) {
  if (atsakymas.status !== true) throw new DatuNera('šaltinis nerado tokios vietovės ar rūšies (status: false)', false);
  const { min, max, dates } = atsakymas.return ?? {};
  const datos = Object.keys(dates ?? {}).sort();
  if (!datos.length) throw new DatuNera('šaltinis negrąžino nė vienos datos', true);
  if (!arData(String(min)) || !arData(String(max))) throw new Error('atsakyme nėra teisingų min ir max datų');
  const netinkamos = datos.filter((d) => !arData(d) || d < min || d > max);
  if (netinkamos.length) throw new Error(`netinkamos datos: ${netinkamos.slice(0, 3).join(', ')}`);
  return datos;
}

const klaidosTekstas = (e) => (e?.name === 'TimeoutError' ? `neatsakė per ${LAUKIMO_RIBA / 1000} s`
  : e?.cause?.code ? `nepavyko prisijungti (${e.cause.code})`
  : e?.message ?? String(e));

/** Viena užklausa vienai rūšiai, nesulaukus suprantamo atsakymo – iki 2 pakartojimų. */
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
      const turinys = await r.text();
      try { atsakymas = JSON.parse(turinys); } catch { /* ne JSON */ }
      if (typeof atsakymas?.status !== 'boolean') throw new Error('atsakymas nesuprantamas (ne toks, kokio tikimasi)');
    } catch (e) {
      klaida = e;
      continue;
    }
    // Suprantamas, bet netinkamas atsakymas pakartojus nepasikeis – nebekartojama
    return skaitytiAtsakyma(atsakymas);
  }
  throw new SaltinisNeveikia(`šaltinis neveikia: ${klaidosTekstas(klaida)}`);
}

const metuKiekis = (datos, metai) => datos.filter((d) => d.startsWith(`${metai}-`));

/** Pritaiko gautas datas turimiems metų failams.
    `failai` – { 2026: { metai, menesiai, … } }, `gauta` – { rusiesId: datos }.
    `saltinisTvarkoje` – apie visas rūšis atsakyta be klaidų. Grąžina tik pasikeitusius failus;
    `klaidos` – gauti, bet atmesti kaip įtartini duomenys. */
export function pritaikyti({ failai, gauta, rusys, siandien, saltinisTvarkoje }) {
  const einamieji = Number(siandien.slice(0, 4));
  const klaidos = [];
  const pastabos = [];
  const pakeitimai = [];
  const nauji = {};

  const metai = new Set();
  for (const datos of Object.values(gauta)) for (const d of datos ?? []) metai.add(Number(d.slice(0, 4)));
  for (const m of Object.keys(failai).map(Number)) if (m >= einamieji) metai.add(m);

  for (const m of [...metai].sort()) {
    const senas = failai[m];
    const turimos = metuDatos(m, senas?.menesiai ?? {}, rusys);
    const busimos = structuredClone(turimos);
    const rankinis = senas !== undefined && senas.saltinis !== 'automatinis';
    // Kitų metų grafiką administratorius gali suvesti anksčiau, nei jį paskelbia šaltinis, – tai ne gedimas
    if (rankinis && m > einamieji && Object.values(turimos).some((d) => d.length)
      && Object.values(gauta).some(Boolean) && !Object.values(gauta).some((d) => metuKiekis(d ?? [], m).length)) {
      pastabos.push(`${m} m.: šaltinis grafiko dar neskelbia, paliktas suvestas ranka`);
      continue;
    }
    const klaiduBuvo = klaidos.length;
    for (const { id, pavadinimas } of rusys) {
      if (!gauta[id]) continue; // klaida jau užrašyta, turimi duomenys paliekami
      const naujos = metuKiekis(gauta[id], m);
      const buvo = turimos[id].length;
      if (m < einamieji) {
        // Praėję metai – archyvas: šaltinis senas datas gali pamažu išmesti
        if (naujos.length < buvo || !naujos.length) continue;
      } else if (naujos.length * 2 < buvo) {
        klaidos.push(`${pavadinimas}, ${m} m.: šaltinis grąžino ${naujos.length} datų, o turėta ${buvo} – palikti turimi duomenys`);
        continue;
      }
      if (naujos.join() !== turimos[id].join()) {
        pakeitimai.push(`${pavadinimas}, ${m} m.: ${buvo} → ${naujos.length} datų`);
        busimos[id] = naujos;
      }
    }
    if (JSON.stringify(busimos) === JSON.stringify(turimos)) {
      // Ranka išsaugotas grafikas sutampa su šaltiniu – vėl laikomas automatiniu. Kitaip po atsitiktinio
      // išsaugojimo per /admin šaltinio eilutė ir patikros data svetainėje dingtų visam laikui
      if (!rankinis || m < einamieji || !saltinisTvarkoje || klaidos.length > klaiduBuvo) continue;
      pakeitimai.push(`${m} m.: ranka išsaugotas grafikas sutampa su šaltiniu – vėl pažymėtas kaip automatinis`);
    }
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
  return { nauji, pakeitimai, klaidos, pastabos };
}

/** Ar įrašyti šios dienos patikros datą. Kad istorija neprisipildytų vienodų įrašų, be kitų pakeitimų ji
    atnaujinama tik pasenusi. */
export function arIrasytiZyma({ irasyta, siandien, yraPakeitimu }) {
  if (irasyta === siandien) return false;
  return yraPakeitimu || !arData(String(irasyta)) || pridetiDienu(irasyta, ZYMOS_AMZIUS) < siandien;
}

/** Visas darbas: nustatymai → užklausos → failai.
    `busena` – isjungta, pavyko arba nepavyko; `klaidos` – kodėl nepavyko; `pastabos` – ne klaidos. */
export async function atnaujinti({ katalogas, siandien = siandienLietuvoje(), fetch: siusti, pauze = PAUZE }) {
  const skaityti = async (f) => YAML.parse(await readFile(path.join(katalogas, f), 'utf8'));
  const nustatymai = await skaityti('data/atliekos.yml');
  if (nustatymai?.automatinis_atnaujinimas === false) {
    return { busena: 'isjungta', pakeitimai: [], klaidos: [], pastabos: [], failai: [] };
  }
  const vietove = String(nustatymai?.vietove ?? '').trim();
  const rusys = (await skaityti('data/atlieku-rusys.yml')).rusys;

  const klaidos = [];
  const pastabos = [];
  const gauta = {}; // tik tos rūšys, kurių datos gautos
  const beDatu = [];
  for (const [i, { id, saltinio_tipas, pavadinimas }] of rusys.entries()) {
    if (i) await miegoti(pauze);
    try {
      gauta[id] = await gautiDatas(saltinio_tipas, vietove, { fetch: siusti, pauze });
    } catch (e) {
      if (e instanceof DatuNera) {
        beDatu.push({ id, pavadinimas, klaida: e });
        continue;
      }
      klaidos.push(`${pavadinimas}: ${e.message}`);
      if (!(e instanceof SaltinisNeveikia)) continue;
      // Neveikiantis šaltinis toliau neklausinėjamas
      const likusios = rusys.slice(i + 1).map((r) => r.pavadinimas);
      if (likusios.length) klaidos.push(`${likusios.join(', ')}: nebeklausta, nes šaltinis neveikia`);
      break;
    }
  }

  const grafikai = path.join(katalogas, 'content/atlieku-grafikai');
  const failai = {};
  for (const f of await readdir(grafikai)) {
    const m = /^(\d{4})\.yml$/.exec(f);
    if (m) failai[m[1]] = await skaityti(`content/atlieku-grafikai/${f}`);
  }

  // Rūšis, kurios šaltinis nebeskelbia, – ne gedimas, jei ir svetainėje jos datų į priekį nėra: kitaip darbas
  // būtų raudonas kas savaitę. Bet jei nerasta nė viena rūšis, greičiausiai neteisinga vietovė
  const saltinisRado = Object.values(gauta).some(Boolean) || beDatu.some(({ klaida }) => klaida.rasta);
  for (const { id, pavadinimas, klaida } of beDatu) {
    const rodoma = Object.entries(failai).some(([m, f]) =>
      metuDatos(Number(m), f?.menesiai ?? {}, [{ id }])[id].some((d) => d >= siandien));
    if (saltinisRado && !rodoma) pastabos.push(`${pavadinimas}: ${klaida.message}; svetainėje būsimų datų irgi nėra`);
    else klaidos.push(`${pavadinimas}: ${klaida.message}`);
  }

  const r = pritaikyti({ failai, gauta, rusys, siandien, saltinisTvarkoje: !klaidos.length });
  for (const [m, turinys] of Object.entries(r.nauji)) {
    await writeFile(path.join(grafikai, `${m}.yml`), YAML.stringify(turinys), 'utf8');
  }
  klaidos.push(...r.klaidos);
  pastabos.push(...r.pastabos);

  if (!klaidos.length) {
    const irasyta = await skaityti(ZYMOS_FAILAS).then((z) => z?.patikrinta, () => undefined);
    if (arIrasytiZyma({ irasyta, siandien, yraPakeitimu: r.pakeitimai.length > 0 })) {
      await writeFile(path.join(katalogas, ZYMOS_FAILAS), '# Kada grafikas paskutinį kartą sutikrintas su šaltiniu. Rašo importo skriptas, ranka nekeisti.\n'
        + YAML.stringify({ patikrinta: siandien }), 'utf8');
    }
  }
  return { busena: klaidos.length ? 'nepavyko' : 'pavyko', pakeitimai: r.pakeitimai, klaidos, pastabos, failai: Object.keys(r.nauji) };
}

async function pagrindinis() {
  const { GITHUB_ACTIONS, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY, SB_GRAFIKO_ADRESAS, SB_TURINYS } = process.env;
  let r;
  try {
    r = await atnaujinti({ katalogas: path.resolve(SB_TURINYS ?? 'src') });
  } catch (e) {
    r = { busena: 'nepavyko', pakeitimai: [], klaidos: [`importas nutrūko: ${e.message}`], pastabos: [] };
  }

  const klaidos = r.klaidos.map((x) => x.replace(/\s+/g, ' '));
  const eilutes = [];
  if (SB_GRAFIKO_ADRESAS) eilutes.push('**Bandymas:** į gargzdusvara.eu nesikreipta.', '');
  if (r.busena === 'isjungta') eilutes.push('„Atnaujinti automatiškai“ nustatymuose išjungta, todėl į gargzdusvara.eu nesikreipta.');
  else {
    eilutes.push(klaidos.length ? 'Patikra nepavyko.' : 'Patikra pavyko: grafikas sutikrintas su gargzdusvara.eu.');
    if (r.pakeitimai.length) eilutes.push('', 'Pakeista:', '', ...r.pakeitimai.map((x) => `- ${x}`));
    else if (!klaidos.length) eilutes.push('', 'Pakeitimų nėra.');
    if (r.pastabos.length) eilutes.push('', 'Pastabos:', '', ...r.pastabos.map((x) => `- ${x}`));
  }
  console.log(eilutes.join('\n'));
  for (const x of klaidos) console.log(GITHUB_ACTIONS ? `::warning title=Atliekų grafikas::${x}` : `- ${x}`);
  if (GITHUB_STEP_SUMMARY) await appendFile(GITHUB_STEP_SUMMARY, `\n${eilutes.join('\n')}\n`);
  // Priežastis, jau publikavus svetainę, parodo deploy.yml darbas „Atliekų grafiko patikra“
  if (GITHUB_OUTPUT) await appendFile(GITHUB_OUTPUT, `klaidos<<PABAIGA_${process.pid}\n${klaidos.map((x) => `- ${x}`).join('\n')}\nPABAIGA_${process.pid}\n`);
  if (r.busena === 'nepavyko') process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await pagrindinis();
