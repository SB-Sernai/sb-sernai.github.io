/* Savaitės lenta fiksuotomis datomis – su tikrais 2026 ir 2027 m. grafikais iš gargzdusvara.eu */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import YAML from 'yaml';
import { artimiausias, metuDatos, skaitytiDienas, stulpelioPavadinimas, stulpeliai, sujungti, type IsvezimoDatos, type Rusis } from '../src/lib/atliekos.ts';
import { galiojimas, isvezimoSakinys, pakanka, savaite, savaitesHtml, siandienosTekstas, vanduoSiandien, vandensBusena, type LentosDuomenys, type LentosRenginys } from '../src/lib/savaite.ts';

const RUSYS: Rusis[] = YAML.parse(readFileSync('src/data/atlieku-rusys.yml', 'utf8')).rusys;
const pavyzdys = JSON.parse(readFileSync('tests/pavyzdziai/ziauku-k-2026-12-28.json', 'utf8')) as Record<string, { return: { dates: Record<string, 1> } }>;
const visos: IsvezimoDatos = Object.fromEntries(Object.entries(pavyzdys).map(([id, a]) => [id, Object.keys(a.return.dates).sort()]));
const tikMetu = (m: number): IsvezimoDatos => Object.fromEntries(Object.entries(visos).map(([id, d]) => [id, d.filter((x) => x.startsWith(`${m}-`))]));
const DIENOS = ['', '10–12 val.', '17–19 val.', '10–12 val.', '17–19 val.', '10–13 val.', '10–12 val.'];
const TALKA: LentosRenginys = { data: '2026-10-04', pavadinimas: 'Rudens talka', nuoroda: '/renginiai/talka/', laikas: '11:00', vieta: 'Prie būstinės' };
const lenta = (sezonas: boolean, papildomai: Partial<LentosDuomenys> = {}): LentosDuomenys => ({
  galioja: galiojimas('2026-12-28', visos), rusys: RUSYS, datos: visos, vanduo: { sezonas, pastaba: 'Sezonas baigtas rugsėjo 14 d.', dienos: DIENOS }, renginiai: [TALKA], ...papildomai,
});

/** Neskaidomi tarpai lyginant prilyginami paprastiems. */
const be = (t: string): string => t.replaceAll('\u00a0', ' ');

test('2026-07-27 – vasaros pirmadienis', () => {
  const d = lenta(true);
  const { dienos, rami } = savaite(d, '2026-07-27');
  assert.equal(rami, false);
  assert.deepEqual(dienos.map((x) => x.numeris), [27, 28, 29, 30, 31, 1, 2]);
  assert.deepEqual(dienos.map((x) => x.menuo), ['liepos', null, null, null, null, 'rugpjūčio', null]);
  assert.deepEqual(dienos.map((x) => x.vanduo), DIENOS);
  assert.equal(be(siandienosTekstas('2026-07-27')), 'Pirmadienis, liepos 27 d.');
  assert.equal(be(vanduoSiandien(d.vanduo, '2026-07-27')), 'Šiandien netiekiamas');
  assert.equal(vandensBusena(d.vanduo, '2026-07-28').reiksme, 'Vanduo tiekiamas 10–12 val.');
  const kada = artimiausias(d.datos, d.rusys, '2026-07-27');
  assert.ok(kada && dienos.some((x) => x.data === kada.data && x.atliekos.length));
});

test('2026-09-30 – keičiasi mėnuo, sekmadienį renginys', () => {
  const { dienos, rami } = savaite(lenta(false), '2026-09-30');
  assert.equal(rami, false);
  assert.equal(dienos[0]?.data, '2026-09-28');
  assert.deepEqual(dienos.map((x) => x.menuo), ['rugsėjo', null, null, 'spalio', null, null, null]);
  assert.deepEqual(dienos.map((x) => x.siandien), [false, false, true, false, false, false, false]);
  assert.deepEqual(dienos.map((x) => x.praejusi), [true, true, false, false, false, false, false]);
  assert.deepEqual(dienos[6]?.renginiai, [TALKA]);
  assert.ok(dienos.every((x) => x.vanduo === null), 'ne sezono metu vandens laikas nerodomas');
  assert.equal(be(vanduoSiandien(lenta(false).vanduo, '2026-09-30')), 'Sezonas baigtas rugsėjo 14 d.');
});

test('2026-12-28 – metų sandūra', () => {
  const d = lenta(false);
  const { dienos } = savaite(d, '2026-12-28');
  assert.equal(dienos[6]?.data, '2027-01-03');
  assert.deepEqual(dienos[3]?.atliekos.map((r) => r.id), ['komunalines', 'plastikas_popierius']);
  assert.equal(be(isvezimoSakinys(d, '2026-12-28')), 'Ketvirtadienį, gruodžio 31 d. – komunalinės atliekos, plastikas ir popierius');
  assert.equal(be(isvezimoSakinys(d, '2026-12-30')), 'Rytoj, gruodžio 31 d. – komunalinės atliekos, plastikas ir popierius');
  assert.equal(be(isvezimoSakinys(d, '2026-12-31')), 'Šiandien, gruodžio 31 d. – komunalinės atliekos, plastikas ir popierius');
});

test('2027-01-04 – pirmoji naujų metų savaitė: vežamas tik stiklas', () => {
  const d = lenta(false);
  const { dienos, rami } = savaite(d, '2027-01-04');
  assert.equal(rami, false);
  assert.deepEqual(dienos.flatMap((x) => x.atliekos.map((r) => `${x.data} ${r.id}`)), ['2027-01-07 stiklas']);
  assert.equal(be(isvezimoSakinys(d, '2027-01-04')), 'Ketvirtadienį, sausio 7 d. – stiklas');
});

test('2027-01-18 – rami savaitė, artimiausias išvežimas randamas vėliau', () => {
  const d = lenta(false);
  const { dienos, rami } = savaite(d, '2027-01-18');
  assert.equal(rami, true);
  // Tuščios dienos langelyje – tik savaitės diena ir skaičius, be tuščio sąrašo
  assert.equal(savaitesHtml(dienos).match(/<li class="day/g)?.length, 7);
  assert.doesNotMatch(savaitesHtml(dienos), /Nieko nenumatyta|<ul/);
  assert.equal(be(isvezimoSakinys(d, '2027-01-18')), 'Ketvirtadienį, sausio 28 d. – komunalinės atliekos, plastikas ir popierius');
});

test('kitų metų grafiko nėra', () => {
  const d = lenta(false, { datos: tikMetu(2026) });
  assert.match(be(isvezimoSakinys(d, '2026-12-28')), /^Ketvirtadienį, gruodžio 31 d\./);
  assert.equal(be(isvezimoSakinys(d, '2027-01-01')), 'Vėlesnis grafikas dar nepaskelbtas');
  assert.equal(be(isvezimoSakinys({ ...d, datos: {} }, '2027-01-01')), 'Vėlesnis grafikas dar nepaskelbtas');
});

test('įrašytų duomenų pakanka nuo kūrimo savaitės iki paskutinio žinomo išvežimo', () => {
  const kada = (sukurta: string, datos: IsvezimoDatos, dienos: string[]): boolean[] =>
    dienos.map((x) => pakanka(lenta(false, { datos, galioja: galiojimas(sukurta, datos) }), x));
  // Paskutinis 2027 m. išvežimas – gruodžio 30 d.; vakarykštė diena – kai lankytojo laikrodis vėluoja
  assert.deepEqual(kada('2026-12-28', visos, ['2026-12-27', '2026-12-28', '2027-12-30']), [true, true, true]);
  assert.deepEqual(kada('2026-12-28', visos, ['2026-12-20', '2027-12-31', '2028-02-01']), [false, false, false]);
  // Kitų metų grafikas dar nepaskelbtas: lenta rodoma ir po paskutinio išvežimo, kol puslapis nesenesnis nei dvi savaitės
  assert.deepEqual(kada('2027-01-04', tikMetu(2026), ['2027-01-04', '2027-01-18', '2027-01-19']), [true, true, false]);
  assert.deepEqual(kada('2027-01-04', {}, ['2027-01-18', '2027-01-19']), [true, false]);
});

test('lentelės stulpeliai: vienodos rūšys sujungiamos, tuščios – ne', () => {
  const s = stulpeliai(2027, visos, RUSYS);
  assert.deepEqual(s.map((x) => x.rusys.map((r) => r.id)), [['komunalines', 'plastikas_popierius'], ['stiklas'], ['zaliosios']]);
  assert.equal(stulpelioPavadinimas(s[0]?.rusys ?? [], 'pavadinimas'), 'Komunalinės, plastikas-popierius');
  assert.equal(stulpeliai(2027, {}, RUSYS).length, 4);
});

test('ranka įvesti sąrašai skaitomi atlaidžiai', () => {
  assert.deepEqual(skaitytiDienas('2, 16,30', 2026, 1).dienos, [2, 16, 30]);
  assert.deepEqual(skaitytiDienas('16; 2 30', 2026, 1).dienos, [2, 16, 30]);
  assert.deepEqual(skaitytiDienas(14, 2026, 1).dienos, [14]);
  assert.deepEqual(skaitytiDienas('30, 2, x', 2026, 2), { dienos: [2], klaidos: ['30', 'x'] });
  assert.deepEqual(skaitytiDienas(null, 2026, 2).dienos, []);
  const ispejimai: string[] = [];
  metuDatos(2026, { vasaris: { stiklas: '31' } }, RUSYS, (z) => ispejimai.push(z));
  assert.equal(ispejimai.length, 1);
});

test('lentoje tekstai saugiai įterpiami į HTML', () => {
  const r = { ...TALKA, data: '2027-01-04', pavadinimas: '<img src=x onerror=alert(1)>' };
  assert.ok(!savaitesHtml(savaite(lenta(false, { renginiai: [r] }), '2027-01-04').dienos).includes('<img'));
});

test('kelių metų datos sujungiamos ir surikiuojamos', () => {
  assert.deepEqual(sujungti([{ a: ['2027-01-02'] }, { a: ['2026-12-31', '2027-01-02'] }]), { a: ['2026-12-31', '2027-01-02'] });
});
