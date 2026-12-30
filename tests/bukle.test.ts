/* Talpos ribos, būsenos ir jų žodžiai, įspėjimai, įkėlimo kontrolė, publikavimo būsena iš „GitHub“ atsakymų */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import YAML from 'yaml';
import {
  LAIKO_RIBA, NUOTRAUKOS_KOEFICIENTAS, NUOTRAUKOS_PEDSAKAS, TALPOS_RIBA, arBusena, arPublikuoti, domenas, grafikas, grafikoPatikra, isvada, mb,
  netelpa, pedsakas, poreikis, procentai, savaitiniaiIspejimai, talposBusena, telpaNuotrauku, virsytaPranesimas, type Busena,
} from '../src/lib/bukle.ts';
import { imtiKarta, priminimuDarbas, publikavimas, saugyklosDydis, savaitinisDarbas, type Imti } from '../src/lib/github.ts';
import { dydziai, kategorija, papildytiBusena } from '../src/lib/talpa.ts';

const R = TALPOS_RIBA;
const SIANDIEN = '2027-03-01';
const busena = (uzimta: number, keisti: Partial<Busena> = {}): Busena => ({
  sukurta: '2027-03-01T08:00:00.000Z', irasas: null, riba: R,
  dydziai: { nuotraukos: uzimta - 11e6, dokumentai: 5e6, svetaine: 6e6, is_viso: uzimta },
  kiekiai: { albumai: 12, nuotraukos: 340, dokumentai: 8, naujienos: 20, renginiai: 4 },
  nuotraukos_pedsakas: 300_000, kurimo_trukme: 12.5,
  atliekos: { automatika: true, patikrinta: '2027-03-01', pavyko: true }, priminimai: true, domenas_iki: '2029-12-29', cms_versija: '5.26.1', ...keisti,
});
const beTarpu = (t: string | undefined): string => (t ?? '').replaceAll('\u00a0', ' ');

test('riba – 980 MB, o darbo laiko riba sutampa su deploy.yml', () => {
  assert.equal(TALPOS_RIBA, 980_000_000);
  const { jobs } = YAML.parse(readFileSync('.github/workflows/deploy.yml', 'utf8')) as { jobs: { kurimas: { 'timeout-minutes': number } } };
  assert.equal(jobs.kurimas['timeout-minutes'], LAIKO_RIBA);
  assert.ok(LAIKO_RIBA <= 60);
});

test('dydžiai pagal kategorijas: jų suma – visas dist/', () => {
  assert.equal(kategorija('_astro/foto-1.AbCd_123_Z1xYz.webp'), 'nuotraukos');
  assert.equal(kategorija('_astro/piesinys.VGyDo8f8.svg'), 'nuotraukos');
  assert.equal(kategorija('_astro/foto.VGyDo8f8.JPG'), 'nuotraukos');
  assert.equal(kategorija('_astro/besley.DOLSWZ-A.woff2'), 'svetaine');
  assert.equal(kategorija('dokumentai/istatai.pdf'), 'dokumentai');
  assert.equal(kategorija('dokumentai/index.html'), 'svetaine');
  assert.equal(kategorija('favicon.svg'), 'svetaine');
  assert.equal(kategorija('admin/sveltia-cms-5.26.1/sveltia-cms.js'), 'svetaine');
  const d = dydziai([
    { kelias: '_astro/a.VGyDo8f8.webp', baitai: 100 }, { kelias: '_astro/a.css', baitai: 7 }, { kelias: 'dokumentai/a.pdf', baitai: 50 },
    { kelias: 'dokumentai/index.html', baitai: 3 }, { kelias: 'index.html', baitai: 5 },
  ]);
  assert.deepEqual(d, { nuotraukos: 100, dokumentai: 50, svetaine: 15, is_viso: 165, dokumentu: 1, portretai: { baitai: 0, kiekis: 0 } });
});

test('žmonių nuotraukos: skaičiuojamos kaip nuotraukos, bet vidutinio pėdsako nekeičia', () => {
  assert.equal(kategorija('portretai/0a1b2c3d4e5f-288.webp'), 'nuotraukos');
  assert.equal(kategorija('portretai/index.html'), 'svetaine');
  const d = dydziai([{ kelias: '_astro/a.webp', baitai: 100 }, { kelias: 'portretai/aa-192.webp', baitai: 7 }, { kelias: 'portretai/aa-288.webp', baitai: 9 }, { kelias: 'portretai/bb-90.webp', baitai: 2 }]);
  assert.equal(d.nuotraukos, 118);
  assert.deepEqual(d.portretai, { baitai: 18, kiekis: 2 });

  const dist = mkdtempSync(path.join(tmpdir(), 'sb-talpa-'));
  try {
    for (const k of ['admin', '_astro', 'portretai']) mkdirSync(path.join(dist, k));
    const pradine = busena(0);
    writeFileSync(path.join(dist, 'admin/busena.json'), JSON.stringify({ ...pradine, kiekiai: { ...pradine.kiekiai, nuotraukos: 40 } }));
    writeFileSync(path.join(dist, '_astro/a.webp'), 'x'.repeat(400_000));
    for (let i = 0; i < 8; i++) for (const p of [192, 288]) writeFileSync(path.join(dist, `portretai/${i}a-${p}.webp`), 'x'.repeat(1000));
    const b = papildytiBusena(dist, 'abc', 6);
    assert.equal(b.dydziai.nuotraukos, 416_000);
    assert.equal(b.kiekiai.nuotraukos, 48);
    assert.equal(b.nuotraukos_pedsakas, 10_000);
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});

test('būklės failas įskaičiuoja ir save', () => {
  const dist = mkdtempSync(path.join(tmpdir(), 'sb-talpa-'));
  try {
    mkdirSync(path.join(dist, 'admin'));
    writeFileSync(path.join(dist, 'index.html'), 'x'.repeat(9_800));
    writeFileSync(path.join(dist, 'admin/busena.json'), JSON.stringify(busena(0)));
    const b = papildytiBusena(dist, 'abc', 6.04);
    const irasyta = readFileSync(path.join(dist, 'admin/busena.json'), 'utf8');
    assert.deepEqual(JSON.parse(irasyta), b);
    assert.equal(b.dydziai.is_viso, 9_800 + Buffer.byteLength(irasyta));
    assert.equal(b.dydziai.svetaine, b.dydziai.is_viso);
    assert.equal(b.irasas, 'abc');
    assert.equal(b.kurimo_trukme, 6);
    assert.ok(arBusena(b));
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
  for (const x of [null, {}, [], 'x', { sukurta: 'x', riba: 0 }]) assert.equal(arBusena(x), false);
});

test('talpos būsenos ties ribomis', () => {
  const b = (dalis: number): string => talposBusena(R * dalis, R);
  assert.deepEqual([0.13, 0.69, 0.6999].map(b), ['iprasta', 'iprasta', 'iprasta']);
  assert.deepEqual([0.7, 0.75, 0.8999].map(b), ['mazeja', 'mazeja', 'mazeja']);
  assert.deepEqual([0.9, 0.93, 1].map(b), ['baigiasi', 'baigiasi', 'baigiasi']);
  assert.equal(talposBusena(R + 1, R), 'virsyta');
  assert.deepEqual([0, 1, R * 0.69, R * 0.7, R * 0.8999, R * 0.9, R, R + 1].map((x) => procentai(x, R)), [0, 1, 69, 70, 89, 90, 100, 101]);
});

test('ar publikuoti: lygiai riba dar telpa', () => {
  assert.equal(arPublikuoti(R), true);
  assert.equal(arPublikuoti(R + 1), false);
  assert.equal(beTarpu(virsytaPranesimas(busena(1_012e6).dydziai, R)),
    'Užimta 1 012 MB, o telpa 980 MB: nuotraukos – 1 001 MB, dokumentai – 5 MB, pati svetainė – 6 MB. Lankytojai mato ankstesnę versiją. '
    + 'Ištrinkite nereikalingus albumus ar dokumentus per /admin – svetainė atsinaujins pati.');
});

test('skaičiai žodžiais', () => {
  assert.deepEqual([0, 400, 409_064, 5_400_000, 9_960_000, 124e6, 1_012e6].map((x) => beTarpu(mb(x))),
    ['0 MB', '0,1 MB', '0,4 MB', '5,4 MB', '10 MB', '124 MB', '1 012 MB']);
  assert.deepEqual([[856e6, 400_000], [30e6, 300_000], [2_900_000, 300_000], [300_000, 300_000], [1, 300_000]].map(([l, p]) => beTarpu(telpaNuotrauku(l as number, p as number))),
    ['2 100 nuotraukų', '100 nuotraukų', '9 nuotraukos', '1 nuotrauka', '0 nuotraukų']);
  // Kol nuotraukų mažai, jų vidurkis nieko nesako
  assert.equal(pedsakas(1521, 2), NUOTRAUKOS_PEDSAKAS);
  assert.equal(pedsakas(12e6, 40), 300_000);
});

test('domeno datos slenksčiai: 90 ir 30 dienų', () => {
  const l = (iki: string | null): string => domenas(iki, SIANDIEN).lygis;
  assert.equal(l('2027-05-30'), 'gerai'); // 90 d.
  assert.equal(l('2027-05-29'), 'demesio'); // 89 d.
  assert.equal(l('2027-03-31'), 'demesio'); // 30 d.
  assert.equal(l('2027-03-30'), 'klaida'); // 29 d.
  assert.equal(l(SIANDIEN), 'klaida');
  assert.equal(l('2027-02-28'), 'klaida');
  assert.equal(l(null), 'demesio');
  assert.equal(l('2027-02-30'), 'demesio');
  assert.equal(beTarpu(domenas('2029-12-29', SIANDIEN).tekstas), 'sbsernai.lt apmokėtas iki 2029 m. gruodžio 29 d.');
  assert.match(beTarpu(domenas('2027-03-22', SIANDIEN).tekstas), /iki 2027 m\. kovo 22 d\. Liko 21 diena – pratęskite/);
  assert.match(beTarpu(domenas('2027-02-28', SIANDIEN).tekstas), /buvo apmokėtas iki 2027 m\. vasario 28 d\. Pratęskite domeną/);
});

test('atliekų grafiko patikros rezultatas perimamas iš ankstesnės būklės', () => {
  const p = (x: Omit<Parameters<typeof grafikoPatikra>[0], 'siandien'>): unknown => grafikoPatikra({ ...x, siandien: SIANDIEN });
  assert.deepEqual(p({ baigtis: 'success', irasyta: '2027-02-08' }), { patikrinta: SIANDIEN, pavyko: true });
  assert.deepEqual(p({ baigtis: 'failure', irasyta: '2027-02-08', ankstesne: { patikrinta: '2027-02-22', pavyko: true } }), { patikrinta: '2027-02-22', pavyko: false });
  // Vėlesni kūrimai grafiko netikrina: nesėkmė matoma, kol patikra pavyks
  assert.deepEqual(p({ baigtis: 'skipped', irasyta: '2027-02-08', ankstesne: { patikrinta: '2027-02-22', pavyko: false } }), { patikrinta: '2027-02-22', pavyko: false });
  assert.deepEqual(p({ baigtis: '', irasyta: '2027-02-08' }), { patikrinta: '2027-02-08', pavyko: true });
  assert.deepEqual(p({ irasyta: undefined }), { patikrinta: null, pavyko: true });
  const t = (a: Busena['atliekos']): string => `${grafikas(a).lygis}: ${beTarpu(grafikas(a).tekstas)}`;
  assert.equal(t({ automatika: true, patikrinta: '2027-03-01', pavyko: true }), 'gerai: Tikrinamas automatiškai pirmadieniais, paskutinį kartą – 2027 m. kovo 1 d.');
  assert.equal(t({ automatika: false, patikrinta: '2027-03-01', pavyko: true }), 'gerai: Automatinis tikrinimas išjungtas, grafikas tvarkomas ranka.');
  assert.match(t({ automatika: true, patikrinta: null, pavyko: false }), /^demesio: Paskutinė patikra nepavyko\.$/);
});

test('bendra išvada – vienas sakinys', () => {
  const gerai = { talpa: 'iprasta', domenas: 'gerai', grafikas: 'gerai' } as const;
  const t = (x: Partial<Parameters<typeof isvada>[0]>): string => isvada({ ...gerai, ...x }).tekstas;
  assert.equal(t({}), 'Viskas gerai.');
  assert.equal(t({ talpa: 'mazeja' }), 'Reikia dėmesio: mažėja vietos.');
  assert.equal(t({ talpa: 'baigiasi', domenas: 'demesio' }), 'Reikia dėmesio: baigiasi vieta, artėja domeno pratęsimas.');
  assert.equal(t({ grafikas: 'demesio', savaitinisIsjungtas: true }), 'Reikia dėmesio: nepavyko atliekų grafiko patikra, išjungtas savaitinis darbas.');
  assert.equal(t({ priminimaiNeveikia: true }), 'Reikia dėmesio: neveikia priminimai el. paštu.');
  assert.match(t({ talpa: 'virsyta', nepublikuota: 'x' }), /^Svetainė neatnaujinama: viršyta talpa\./);
  assert.equal(t({ nepublikuota: 'publikavimo darbe nepavyko žingsnis „Testai“' }), 'Svetainė neatnaujinama: publikavimo darbe nepavyko žingsnis „Testai“.');
  assert.match(t({ nezinoma: true }), /nepavyko patikrinti/);
  assert.equal(isvada({ ...gerai, domenas: 'klaida' }).lygis, 'klaida');
});

test('savaitinio įspėjimo sąlygos', () => {
  const i = (b: Busena, darboTrukme = 60): string[] => savaitiniaiIspejimai({ busena: b, darboTrukme, siandien: SIANDIEN }).map(beTarpu);
  assert.deepEqual(i(busena(R * 0.13)), []);
  assert.deepEqual(i(busena(R * 0.8999)), []);
  assert.match(i(busena(R * 0.9))[0] ?? '', /^Vieta baigiasi: užimta 882 MB iš 980 MB \(90 %\)/);
  assert.deepEqual(i(busena(R * 0.13), LAIKO_RIBA * 30), []);
  assert.match(i(busena(R * 0.13), LAIKO_RIBA * 30 + 1)[0] ?? '', /^Svetainės kūrimas užtruko 15 min\., o jam leista 30 min\./);
  assert.deepEqual(i(busena(R * 0.13, { domenas_iki: '2027-03-31' })), []);
  assert.match(i(busena(R * 0.13, { domenas_iki: '2027-03-30' }))[0] ?? '', /Liko 29 dienos/);
  assert.equal(i(busena(R * 0.95, { domenas_iki: '2027-03-30' }), 3000).length, 3);
});

test('įrašo pėdsakas: nuotraukos – su visais dydžiais, PDF ir SVG – tokie, kokie yra', () => {
  assert.equal(poreikis([]), 0);
  assert.equal(poreikis([{ baitai: 200_000, tipas: 'image/webp' }]), Math.round(200_000 * NUOTRAUKOS_KOEFICIENTAS));
  assert.equal(poreikis([{ baitai: 5e6, tipas: 'application/pdf' }, { baitai: 1000, tipas: 'image/svg+xml' }]), 5_001_000);
  const b = busena(R - 3e6);
  assert.equal(netelpa(b, 0), undefined);
  assert.equal(netelpa(b, 3e6), undefined);
  assert.match(beTarpu(netelpa(b, 8.5e6)), /^Neišsaugota – trūksta vietos\. Laisva 3 MB, reikia apie 8,5 MB\. Kelkite mažiau/);
  assert.match(beTarpu(netelpa(b, 1e6, 2.5e6)), /Laisva 0,5 MB/);
  // Be naujų failų išsaugoti galima ir viršijus: kitaip nebūtų galima nieko pataisyti
  assert.equal(netelpa(busena(R + 1e6), 0), undefined);
});

/* „GitHub“ ------------------------------------------------------------------- */

const paleidimas = (conclusion: string | null, keisti = {}): object =>
  ({ id: 7, path: '.github/workflows/deploy.yml', status: conclusion ? 'completed' : 'in_progress', conclusion, html_url: 'https://github.com/x/7', updated_at: '', ...keisti });
const darbas = (name: string, conclusion: string, steps: object[] = []): object => ({ name, conclusion, steps, check_run_url: 'https://api.github.com/cr/1' });
function api(paleidimai: object[], jobs: object[] = [], pastabos: object[] | null = []): { imti: Imti; kviesta: string[] } {
  const kviesta: string[] = [];
  return {
    kviesta,
    imti: async (k) => {
      kviesta.push(k);
      if (k.endsWith('/annotations')) { if (!pastabos) throw new Error('403'); return pastabos; }
      return k.endsWith('/jobs') ? { jobs } : { workflow_runs: paleidimai };
    },
  };
}

test('publikavimo būsena', async () => {
  const kitas = paleidimas('failure', { path: '.github/workflows/kitas.yml' });
  const a = api([kitas, paleidimas('success')]);
  assert.equal((await publikavimas(a.imti)).busena, 'publikuota');
  assert.equal(a.kviesta.length, 1, 'kai viskas gerai – viena užklausa');
  assert.equal((await publikavimas(api([paleidimas(null)]).imti)).busena, 'vyksta');

  // Savaitinis darbas raudonas dėl patikros, bet svetainė publikuota
  const savaitinis = paleidimas('failure', { path: '.github/workflows/naktinis.yml@main' });
  const publikuotas = [darbas('Svetainė / Kūrimas', 'success'), darbas('Svetainė / Publikavimas', 'success'), darbas('Svetainė / Atliekų grafiko patikra', 'failure')];
  assert.equal((await publikavimas(api([savaitinis], publikuotas).imti)).busena, 'publikuota');

  const kurimas = darbas('Kūrimas', 'failure', [{ name: 'Priklausomybės', conclusion: 'success' }, { name: 'Testai', conclusion: 'failure' }]);
  const p = { busena: 'nepavyko', nuoroda: 'https://github.com/x/7', talpa: false };
  assert.deepEqual(await publikavimas(api([paleidimas('failure')], [kurimas, darbas('Publikavimas', 'skipped')]).imti), { ...p, priezastis: 'publikavimo darbe nepavyko žingsnis „Testai“' });
  assert.deepEqual(await publikavimas(api([paleidimas('failure')], [kurimas], null).imti), { ...p, priezastis: 'publikavimo darbe nepavyko žingsnis „Testai“' });
  assert.deepEqual(await publikavimas(api([paleidimas('failure')], [kurimas], [{ title: 'Svetainė nepublikuota – viršyta talpa', message: 'Užimta…' }]).imti), { ...p, talpa: true, priezastis: 'Užimta…' });
  assert.deepEqual(await publikavimas(api([paleidimas('cancelled')], [darbas('Kūrimas', 'cancelled')]).imti), { ...p, priezastis: 'publikavimo darbas atšauktas' });
  assert.deepEqual(await publikavimas(api([paleidimas('failure')], [darbas('Kūrimas', 'timed_out')]).imti), { ...p, priezastis: 'publikavimas užtruko ilgiau, nei leidžiama' });
  await assert.rejects(publikavimas(api([kitas]).imti));

  assert.equal(await saugyklosDydis(async () => ({ size: 1000 })), 1_024_000);
});

test('planinių darbų būsenos – iš bendrų užklausų', async () => {
  const kviesta: string[] = [];
  const imti = (naktinis: string, priminimas: string, paleidimai: object[] = []): Imti => imtiKarta(async (k) => {
    kviesta.push(k);
    return k.startsWith('/actions/workflows') ? { workflows: [{ path: '.github/workflows/naktinis.yml', state: naktinis }, { path: '.github/workflows/priminimas.yml', state: priminimas }] } : { workflow_runs: paleidimai };
  });
  assert.deepEqual(await savaitinisDarbas(imti('active', 'x')), { veikia: true, ranka: false });
  assert.deepEqual(await savaitinisDarbas(imti('disabled_inactivity', 'x')), { veikia: false, ranka: false });
  assert.deepEqual(await savaitinisDarbas(imti('disabled_manually', 'x')), { veikia: false, ranka: true });
  assert.deepEqual(await priminimuDarbas(imti('x', 'disabled_inactivity')), { veikia: false, ranka: false });
  await assert.rejects(savaitinisDarbas(async () => ({ workflows: [] })));

  // Kitų darbų ir dar nebaigtas paleidimas nesvarbūs, sprendžia paskutinis baigtas
  const path = '.github/workflows/priminimas.yml';
  const nepavykes = paleidimas('failure', { path, html_url: 'https://github.com/x/9' });
  const veikia = { veikia: true, ranka: false };
  assert.deepEqual(await priminimuDarbas(imti('x', 'active', [paleidimas('failure'), paleidimas(null, { path }), paleidimas('success', { path }), nepavykes])), veikia);
  assert.deepEqual(await priminimuDarbas(imti('x', 'active', [nepavykes, paleidimas('success', { path })])), { ...veikia, nepavyko: 'https://github.com/x/9' });
  assert.deepEqual(await priminimuDarbas(imti('x', 'active')), veikia, 'dar nepaleistas');

  kviesta.length = 0;
  const visoms = imti('active', 'active', [paleidimas('success')]);
  await Promise.all([publikavimas(visoms), savaitinisDarbas(visoms), priminimuDarbas(visoms)]);
  assert.equal(kviesta.length, 2, 'visoms trims eilutėms – dvi užklausos');
});

/* „Actions“ žingsnis ------------------------------------------------------------ */

async function talposZingsnis(b: Busena, aplinka: Record<string, string> = {}): Promise<{ kodas: number; klaidos: string; rezultatas: string; santrauka: string }> {
  const k = mkdtempSync(path.join(tmpdir(), 'sb-talpa-'));
  try {
    mkdirSync(path.join(k, 'admin'));
    writeFileSync(path.join(k, 'admin/busena.json'), JSON.stringify(b));
    for (const f of ['rezultatas', 'santrauka']) writeFileSync(path.join(k, f), '');
    const env = { ...process.env, GITHUB_ACTIONS: 'true', GITHUB_OUTPUT: path.join(k, 'rezultatas'), GITHUB_STEP_SUMMARY: path.join(k, 'santrauka'), ...aplinka };
    const r = await promisify(execFile)(process.execPath, ['scripts/talpa.mjs', k], { env })
      .then((x) => ({ kodas: 0, klaidos: x.stderr }), (e: { code: number; stderr: string }) => ({ kodas: e.code, klaidos: e.stderr }));
    return { ...r, rezultatas: readFileSync(path.join(k, 'rezultatas'), 'utf8'), santrauka: readFileSync(path.join(k, 'santrauka'), 'utf8') };
  } finally {
    rmSync(k, { recursive: true, force: true });
  }
}

test('„Actions“ žingsnis: telpa – tęsiama, viršyta – klaida su paaiškinimu', async () => {
  const [telpa, maziau, virsyta, bandymas, ilgas] = await Promise.all([
    talposZingsnis(busena(124e6)),
    talposZingsnis(busena(R * 0.93)),
    talposZingsnis(busena(1_012e6)),
    talposZingsnis(busena(6e6), { SB_TALPOS_RIBA: '1000000' }),
    talposZingsnis(busena(124e6), { SB_DARBO_PRADZIA: String(Math.floor(Date.now() / 1000) - LAIKO_RIBA * 60) }),
  ]);
  assert.deepEqual([telpa.kodas, telpa.rezultatas], [0, '']);
  assert.match(beTarpu(telpa.santrauka), /Užimta 124 MB iš 980 MB \(12 %\)/);
  assert.equal(maziau.kodas, 0);
  assert.match(maziau.rezultatas, /^ispejimai=Vieta baigiasi: .+\n$/);
  assert.equal(virsyta.kodas, 1);
  assert.match(beTarpu(virsyta.klaidos), /^::error title=Svetainė nepublikuota – viršyta talpa::Užimta 1 012 MB, o telpa 980 MB: .+atsinaujins pati\.\s*$/);
  assert.match(virsyta.santrauka, /\*\*Ką daryti\.\*\*/);
  assert.doesNotMatch(virsyta.santrauka, /bandymas/);
  assert.equal(bandymas.kodas, 1);
  assert.match(bandymas.klaidos, /Tai bandymas/);
  assert.match(bandymas.santrauka, /\*\*Tai bandymas:\*\*/);
  assert.match(ilgas.rezultatas, /^ispejimai=Svetainės kūrimas užtruko/);
});
