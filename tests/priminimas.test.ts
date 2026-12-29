/* Priminimas el. paštu: kada ir ką rašyti, kad nebūtų dviejų vienodų laiškų. „GitHub“ – netikras serveris šiame faile,
   į tinklą nesikreipiama. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import YAML from 'yaml';
import { metuGrafikai } from '../src/lib/atliekos.ts';
import { siandienLietuvoje } from '../src/lib/datos.ts';
import { APRASAS, PAVADINIMAS, priminimas, type Duomenys } from '../src/lib/priminimas.ts';

const PAVYZDYS = 'tests/pavyzdziai/turinys';
const skaityti = (f: string) => YAML.parse(readFileSync(f, 'utf8'));
const { rusys } = skaityti('src/data/atlieku-rusys.yml') as { rusys: { id: string; zymoje: string }[] };
const grafikai = metuGrafikai([2026, 2027].map((m) => ({ id: String(m), ...skaityti(`${PAVYZDYS}/content/atlieku-grafikai/${m}.yml`) })), rusys);
const nustatymai = { priminimas: 'Konteinerius išstumkite šį vakarą.', priminimas_el_pastu: true };
const beTarpu = (t: string): string => t.replaceAll('\u00a0', ' ');

function rezultatas(siandien: string, keisti: Partial<Duomenys> = {}, bandymas = false): string {
  const p = priminimas({ nustatymai, rusys, grafikai, ...keisti }, { siandien, gavejas: 'savininkas', bandymas });
  return beTarpu('kodel' in p ? p.kodel : p.tekstas);
}

test('gruodžio 30 d. primenama apie gruodžio 31 d.: visas tekstas', () => {
  assert.equal(rezultatas('2026-12-30'), `**Rytoj, ketvirtadienį, gruodžio 31 d., išvežama:**

- komunalinės atliekos
- plastikas ir popierius

Konteinerius išstumkite šį vakarą.

Visas grafikas: https://sbsernai.lt/tvarkarasciai/

Priminimą automatiškai siunčia bendrijos svetainė. Gavėjas: @savininkas

<!-- priminimas:2026-12-31 -->`);
  assert.equal(PAVADINIMAS, 'Priminimas: rytoj išvežamos atliekos');
});

test('rytojus – pagal Lietuvos laiką, nors vykdyklė dirba UTC', () => {
  const kada = (utc: string): string => /^\*\*Rytoj, (.+), išvežama/.exec(rezultatas(siandienLietuvoje(new Date(utc))))?.[1] ?? '';
  assert.equal(kada('2027-01-13T14:50:00Z'), 'ketvirtadienį, sausio 14 d.', '16:50 žiemą');
  assert.equal(kada('2026-07-29T13:50:00Z'), 'ketvirtadienį, liepos 30 d.', '16:50 vasarą');
  assert.equal(kada('2026-12-30T21:59:00Z'), 'ketvirtadienį, gruodžio 31 d.', 'paleidimas vėluoja iki 23:59');
  assert.equal(kada('2026-12-30T22:00:00Z'), '', 'po vidurnakčio rytoj – jau sausio 1 d.');
});

test('metų sandūra: gruodžio 31 d. žiūrimas kitų metų grafikas', () => {
  assert.equal(rezultatas('2026-12-31'), 'Rytoj, penktadienį, sausio 1 d., atliekos neišvežamos.');
  const sausio1 = metuGrafikai([{ id: '2027', metai: 2027, menesiai: { sausis: { stiklas: '1' } } }], rusys);
  assert.match(rezultatas('2026-12-31', { grafikai: sausio1 }), /^\*\*Rytoj, penktadienį, sausio 1 d\., išvežama:\*\*\n\n- stiklas\n\n/);
  assert.equal(rezultatas('2027-12-31'), 'Svetainėje dar nėra 2028 m. atliekų išvežimo grafiko.');
  // Sukurtas, bet dar neužpildytas grafikas – tas pats
  const tuscias = [...grafikai, ...metuGrafikai([{ id: '2028', metai: 2028, menesiai: {} }], rusys)];
  assert.equal(rezultatas('2027-12-31', { grafikai: tuscias }), 'Svetainėje dar nėra 2028 m. atliekų išvežimo grafiko.');
});

test('diena be išvežimo ir trys rūšys', () => {
  assert.equal(rezultatas('2026-12-29'), 'Rytoj, trečiadienį, gruodžio 30 d., atliekos neišvežamos.');
  const trys = metuGrafikai([{ id: '2027', metai: 2027, menesiai: { geguze: { komunalines: '6', stiklas: '6', zaliosios: '6, 29' } } }], rusys);
  assert.match(rezultatas('2027-05-05', { grafikai: trys }), /išvežama:\*\*\n\n- komunalinės atliekos\n- stiklas\n- žaliosios atliekos\n\nKonteinerius/);
});

test('tuščias sakinys praleidžiamas, o priminimas siunčiamas', () => {
  const t = rezultatas('2026-12-30', { nustatymai: { ...nustatymai, priminimas: '' } });
  assert.match(t, /- plastikas ir popierius\n\nVisas grafikas: /);
});

test('išjungus nustatymuose nerašoma nei priminimo, nei bandymo', () => {
  const isjungta = { nustatymai: { ...nustatymai, priminimas_el_pastu: false } };
  for (const bandymas of [false, true]) assert.match(rezultatas('2026-12-30', isjungta, bandymas), /^Priminimai el\. paštu išjungti: /);
});

test('bandymas: artimiausias išvežimas, tas pats tekstas, be datos žymos', () => {
  const tikras = rezultatas('2026-12-30').replace(/\n\n<!--.+$/, '');
  for (const siandien of ['2026-12-20', '2026-12-29', '2026-12-30']) {
    assert.equal(rezultatas(siandien, {}, true), `Bandymas – tai tik patikrinimas, nieko daryti nereikia.\n\n${tikras}`);
  }
  assert.match(rezultatas('2028-06-01', {}, true), /^Bandyti nėra su kuo/);
});

test('/admin: jungiklis tuo vardu, kuris parašytas priminimų įraše', () => {
  const config = readFileSync('public/admin/config.yml', 'utf8');
  assert.match(config, /name: priminimas_el_pastu, label: Siųsti priminimą el\. paštu, widget: boolean, required: false, default: true/);
  assert.match(config, /label: Atliekų grafiko nustatymai\n/);
  assert.match(APRASAS, /sbsernai\.lt dieną prieš .+\n\nIšjungti priminimus: https:\/\/sbsernai\.lt\/admin\/ → „Atliekų grafiko nustatymai“ → „Siųsti priminimą el\. paštu“\.$/);
});

test('darbas: 16:50 Lietuvos laiku, tik būtinos teisės; dėl neveiklumo išjungtą vėl įjungia deploy.yml', () => {
  const darbas = skaityti('.github/workflows/priminimas.yml');
  assert.deepEqual(darbas.on.schedule, [{ cron: '50 16 * * *', timezone: 'Europe/Vilnius' }]);
  assert.deepEqual(darbas.permissions, { contents: 'read', issues: 'write' });
  assert.equal(darbas.jobs.priminimas.permissions, undefined);
  const { savaitinis } = skaityti('.github/workflows/deploy.yml').jobs;
  assert.match(savaitinis.steps[0].run, /for darbas in naktinis\.yml priminimas\.yml; do/);
});

/* Pats skriptas, kaip jį paleidžia priminimas.yml ------------------------------------------- */

interface Irasas { number: number; title: string; body: string; labels: { name: string }[]; assignees: string[]; locked: boolean; open: boolean; komentarai: string[] }
interface Paleista { kodas: number; isvestis: string; santrauka: string }

const valyti: (() => void)[] = [];
after(() => { for (const f of valyti) f(); });

/** Netikra „GitHub“ su atmintimi. `sutrikes(metodas, kelias)` grąžina klaidos kodą arba nieko. */
async function github(sutrikes: (uzklausa: string) => number | undefined = () => undefined): Promise<{ irasai: Irasas[]; uzklausos: string[]; adresas: string }> {
  const irasai: Irasas[] = [];
  const uzklausos: string[] = [];
  const s = createServer(async (q, a) => {
    let turinys = '';
    for await (const d of q) turinys += d;
    const t = turinys ? JSON.parse(turinys) : {};
    const uzklausa = `${q.method} ${q.url}`;
    uzklausos.push(uzklausa);
    const atsakyti = (kodas: number, x?: unknown): void => { a.writeHead(kodas).end(x === undefined ? '' : JSON.stringify(x)); };
    const klaida = sutrikes(uzklausa) ?? (q.headers.authorization === 'Bearer raktas' ? undefined : 401);
    if (klaida) return atsakyti(klaida, { message: 'klaida' });
    const irasas = irasai.find((i) => i.number === Number(/issues\/(\d+)\//.exec(q.url ?? '')?.[1]));
    const url = (n: number, k: number): string => `https://github.com/savininkas/svetaine/issues/${n}#${k}`;
    if (uzklausa === 'POST /graphql') {
      const nodes = irasai.filter((i) => i.open && i.labels.some((z) => z.name === t.variables.zyma)).slice(0, 1)
        .map((i) => ({ number: i.number, locked: i.locked, comments: { nodes: i.komentarai.map((body, k) => ({ body, url: url(i.number, k) })) } }));
      return atsakyti(200, { data: { repository: { issues: { nodes } } } });
    }
    if (uzklausa === 'POST /repos/savininkas/svetaine/issues') {
      const naujas: Irasas = { ...t, number: irasai.length + 1, labels: t.labels.map((name: string) => ({ name })), locked: false, open: true, komentarai: [] };
      irasai.push(naujas);
      return atsakyti(201, naujas);
    }
    if (irasas && q.method === 'POST' && q.url?.endsWith('/comments')) {
      irasas.komentarai.push(t.body);
      return atsakyti(201, { html_url: url(irasas.number, irasas.komentarai.length - 1) });
    }
    if (irasas && q.method === 'PUT' && q.url?.endsWith('/lock')) { irasas.locked = true; return atsakyti(204); }
    return atsakyti(404, {});
  });
  await new Promise<void>((r) => { s.listen(0, '127.0.0.1', r); });
  valyti.push(() => s.close());
  return { irasai, uzklausos, adresas: `http://127.0.0.1:${(s.address() as AddressInfo).port}` };
}

function turinys(): string {
  const k = mkdtempSync(path.join(tmpdir(), 'sb-priminimas-'));
  valyti.push(() => rmSync(k, { recursive: true, force: true }));
  cpSync(PAVYZDYS, k, { recursive: true });
  cpSync('src/data/atlieku-rusys.yml', path.join(k, 'data/atlieku-rusys.yml'));
  return k;
}

function paleisti(adresas: string, aplinka: Record<string, string>, parametrai = ['--siusti']): Promise<Paleista> {
  const santrauka = path.join(turinys(), 'santrauka');
  writeFileSync(santrauka, '');
  const env = {
    ...process.env, SIANDIEN: '2026-12-30', SB_TURINYS: turinys(), GITHUB_ACTIONS: 'true', GITHUB_API_URL: adresas,
    GITHUB_REPOSITORY: 'savininkas/svetaine', GITHUB_STEP_SUMMARY: santrauka, GH_TOKEN: 'raktas', BANDYMAS: '', ...aplinka,
  };
  return new Promise((r) => {
    execFile(process.execPath, ['scripts/priminimas.mjs', ...parametrai], { env }, (e, stdout, stderr) =>
      r({ kodas: e ? Number(e.code) : 0, isvestis: beTarpu(stdout + stderr), santrauka: beTarpu(readFileSync(santrauka, 'utf8')) }));
  });
}

test('pirmas kartas – sukuriamas įrašas; tą pačią dieną paleidus vėl, antro priminimo nėra; kita diena – tame pačiame įraše', async () => {
  const g = await github();
  const pirmas = await paleisti(g.adresas, {});
  assert.equal(pirmas.kodas, 0, pirmas.isvestis);
  assert.match(pirmas.santrauka, /Parašyta: https:.+\n\n> \*\*Rytoj, ketvirtadienį, gruodžio 31 d\., išvežama:\*\*/);
  const { komentarai, ...irasas } = g.irasai[0] as Irasas;
  assert.deepEqual(irasas, { number: 1, title: PAVADINIMAS, body: APRASAS, labels: [{ name: 'priminimas' }], assignees: ['savininkas'], locked: true, open: true });
  // Jungiklio lauko pavyzdiniuose nustatymuose nėra – laikoma, kad įjungta. Sakinys – iš nustatymų
  assert.match(komentarai[0] ?? '', /Bandomasis priminimas išvakarėms\./);

  const antras = await paleisti(g.adresas, {});
  assert.deepEqual([antras.kodas, komentarai.length], [0, 1]);
  assert.match(antras.santrauka, /apie šį išvežimą jau priminta – https:/);

  await paleisti(g.adresas, { SIANDIEN: '2027-01-06' });
  assert.deepEqual([g.irasai.length, komentarai.length], [1, 2]);
  assert.match(komentarai[1] ?? '', /- stiklas\n/);
  assert.equal(g.uzklausos.filter((u) => u.startsWith('PUT')).length, 1, 'užrakinama vieną kartą');
});

test('bandymo laiškas tikro priminimo neužkerta, o „tik parodyti“ nieko nerašo', async () => {
  const g = await github();
  const rodoma = await paleisti(g.adresas, { BANDYMAS: 'tik parodyti' });
  assert.match(rodoma.santrauka, /Niekas nesiunčiama, tik parodoma\. Būtų parašyta:\n\n> \*\*Rytoj/);
  const vietoje = await paleisti(g.adresas, {}, []);
  assert.match(vietoje.isvestis, /Niekas nesiunčiama/);
  assert.deepEqual(g.uzklausos, []);

  assert.equal((await paleisti(g.adresas, { BANDYMAS: 'bandymo laiškas', SIANDIEN: '2026-12-29' })).kodas, 0);
  await paleisti(g.adresas, { BANDYMAS: 'ne' });
  assert.deepEqual(g.irasai.map((i) => i.komentarai.map((k) => k.split(' ')[0])), [['Bandymas', '**Rytoj,']]);
});

test('uždarius įrašą, kitą kartą sukuriamas naujas', async () => {
  const g = await github();
  await paleisti(g.adresas, {});
  (g.irasai[0] as Irasas).open = false;
  await paleisti(g.adresas, { SIANDIEN: '2027-01-06' });
  assert.deepEqual(g.irasai.map((i) => i.komentarai.length), [1, 1]);
});

test('nėra ko priminti – žalia, su priežastimi ir be užklausų', async () => {
  const g = await github();
  const r = await paleisti(g.adresas, { SIANDIEN: '2026-12-29' });
  assert.equal(r.kodas, 0);
  assert.match(r.santrauka, /Priminimas nerašomas\. Rytoj, trečiadienį, gruodžio 30 d\., atliekos neišvežamos\./);
  assert.deepEqual(g.uzklausos, []);
});

test('klaida – raudona su paaiškinimu', async () => {
  const neveikia = await paleisti((await github(() => 503)).adresas, {});
  assert.equal(neveikia.kodas, 1);
  assert.match(neveikia.isvestis, /::error title=Priminimas apie atliekų išvežimą nepavyko::„GitHub“ API POST \/graphql: 503/);
  assert.match(neveikia.santrauka, /\*\*Nepavyko\.\*\*/);

  // Neužrakinus priminimas jau išsiųstas: raudona, bet paleidus dar kartą antro laiško nėra
  const g = await github((u) => (u.endsWith('/lock') ? 403 : undefined));
  assert.equal((await paleisti(g.adresas, {})).kodas, 1);
  assert.equal((await paleisti(g.adresas, {})).kodas, 0);
  assert.deepEqual(g.irasai.map((i) => i.komentarai.length), [1]);

  // Sugadintas failas kuriant svetainę tik įspėja, o čia yra klaida
  for (const f of ['data/atliekos.yml', 'content/atlieku-grafikai/2027.yml']) {
    const SB_TURINYS = turinys();
    writeFileSync(path.join(SB_TURINYS, f), 'a: [1\nb: {');
    const r = await paleisti((await github()).adresas, { SB_TURINYS });
    assert.equal(r.kodas, 1, f);
    assert.match(r.isvestis, new RegExp(`${f} nepavyko perskaityti`));
  }
});
