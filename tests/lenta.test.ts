/* Savaitės lenta fiksuotomis datomis – su tikrais 2026 ir 2027 m. grafikais iš gargzdusvara.eu */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import YAML from 'yaml';
import { pridetiDienu, savaitesDiena } from '../src/lib/datos.ts';
import { artimiausias, metuDatos, skaitytiDienas, stulpelioPavadinimas, stulpeliai, sujungti, type IsvezimoDatos, type Rusis } from '../src/lib/atliekos.ts';
import { galiojimas, isvezimoPriminimas, isvezimoSakinys, pakanka, savaite, savaitesHtml, siandienosTekstas, vanduoSiandien, vandensBusena, type LentosDuomenys, type LentosRenginys } from '../src/lib/savaite.ts';

const RUSYS: Rusis[] = YAML.parse(readFileSync('src/data/atlieku-rusys.yml', 'utf8')).rusys;
const pavyzdys = JSON.parse(readFileSync('tests/pavyzdziai/ziauku-k-2026-12-28.json', 'utf8')) as Record<string, { return: { dates: Record<string, 1> } }>;
const visos: IsvezimoDatos = Object.fromEntries(Object.entries(pavyzdys).map(([id, a]) => [id, Object.keys(a.return.dates).sort()]));
const tikMetu = (m: number): IsvezimoDatos => Object.fromEntries(Object.entries(visos).map(([id, d]) => [id, d.filter((x) => x.startsWith(`${m}-`))]));
const DIENOS = ['', '10–12 val.', '17–19 val.', '10–12 val.', '17–19 val.', '10–13 val.', '10–12 val.'];
const TALKA: LentosRenginys = { data: '2026-10-04', pavadinimas: 'Rudens talka', nuoroda: '/renginiai/talka/', laikas: '11:00', vieta: 'Prie būstinės' };
const lenta = (sezonas: boolean, papildomai: Partial<LentosDuomenys> = {}): LentosDuomenys => ({
  galioja: galiojimas('2026-12-28', visos), rusys: RUSYS, datos: visos, priminimas: 'Konteinerius išstumkite šį vakarą.', vanduo: { sezonas, pastaba: 'Sezonas baigtas rugsėjo 14 d.', dienos: DIENOS }, renginiai: [TALKA], ...papildomai,
});

/** Neskaidomi tarpai lyginant prilyginami paprastiems. */
const be = (t: string): string => t.replaceAll('\u00a0', ' ');

test('2026-07-27 – vasaros pirmadienis', () => {
  const d = lenta(true);
  const { dienos, rami } = savaite(d, '2026-07-27');
  assert.equal(rami, false);
  assert.deepEqual(dienos.map((x) => x.numeris), [27, 28, 29, 30, 31, 1, 2]);
  assert.deepEqual(dienos.map((x) => x.menuo), [null, null, null, null, null, 'rugpjūčio', null]);
  assert.deepEqual(dienos.map((x) => x.vanduo), DIENOS);
  assert.equal(be(siandienosTekstas('2026-07-27')), 'Pirmadienis, liepos 27 d.');
  assert.equal(be(vanduoSiandien(d.vanduo, '2026-07-27')), 'Šiandien netiekiamas');
  assert.equal(vandensBusena(d.vanduo, '2026-07-28').reiksme, 'Vanduo tiekiamas 10–12 val.');
  const kada = artimiausias(d.datos, d.rusys, '2026-07-27');
  assert.ok(kada && dienos.some((x) => x.data === kada.data && x.atliekos.length));
});

test('2026-09-30, trečiadienis – lenta nuo šiandien, keičiasi mėnuo, sekmadienį renginys', () => {
  const { dienos, rami } = savaite(lenta(false), '2026-09-30');
  assert.equal(rami, false);
  assert.deepEqual(dienos.map((x) => x.data), ['2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06']);
  assert.deepEqual(dienos.map((x) => x.vardas), ['trečiadienis', 'ketvirtadienis', 'penktadienis', 'šeštadienis', 'sekmadienis', 'pirmadienis', 'antradienis']);
  assert.deepEqual(dienos.map((x) => x.menuo), [null, 'spalio', null, null, null, null, null]);
  assert.deepEqual(dienos.map((x) => x.siandien), [true, false, false, false, false, false, false]);
  assert.deepEqual(dienos.map((x) => x.raudona), [false, false, false, false, true, false, false]);
  assert.deepEqual(dienos[4]?.renginiai, [TALKA]);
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

test('2027-01-10, sekmadienis – lentoje jau ir kito ketvirtadienio išvežimas', () => {
  const { dienos, rami } = savaite(lenta(false), '2027-01-10');
  assert.equal(rami, false);
  assert.deepEqual([dienos[0]?.data, dienos[6]?.data, dienos.length], ['2027-01-10', '2027-01-16', 7]);
  assert.deepEqual(dienos.map((x) => x.vardas).filter((_, i) => i === 0 || i === 6), ['sekmadienis', 'šeštadienis']);
  assert.deepEqual(dienos.filter((x) => x.atliekos.length).map((x) => x.data), ['2027-01-14']);
  assert.deepEqual(dienos.map((x) => x.raudona), [true, false, false, false, false, false, false]);
});

test('kad ir kurią dieną lenta prasideda, vandens laikas ir raudona spalva – pagal tikrą savaitės dieną', () => {
  for (let n = 0; n < 7; n++) {
    const siandien = pridetiDienu('2026-07-20', n); // liepos savaitė be švenčių
    const { dienos } = savaite(lenta(true), siandien);
    assert.deepEqual(dienos.map((x) => x.data), Array.from({ length: 7 }, (_, i) => pridetiDienu(siandien, i)));
    for (const x of dienos) {
      assert.equal(x.vanduo, DIENOS[savaitesDiena(x.data)], `${siandien}: ${x.data}`);
      assert.equal(x.raudona, x.vardas === 'sekmadienis', `${siandien}: ${x.data}`);
    }
    assert.equal(dienos.filter((x) => x.vanduo === '').map((x) => x.vardas).join(), 'pirmadienis');
  }
});

test('mėnesio pavadinimas – tik prie pirmosios dienos ir tik jei ji ne šiandiena', () => {
  const pirmoji = savaite(lenta(false), '2027-02-01').dienos;
  assert.deepEqual(pirmoji.map((x) => x.menuo), Array(7).fill(null));
  assert.match(savaitesHtml(pirmoji), /<span class="day__num">1<\/span> <span class="day__flag">Šiandien<\/span><\/div>/);
  assert.doesNotMatch(savaitesHtml(pirmoji), /day__month/);
  assert.deepEqual(savaite(lenta(false), '2027-01-26').dienos.map((x) => x.menuo), [null, null, null, null, null, null, 'vasario']);
  assert.match(savaitesHtml(savaite(lenta(false), '2026-07-28').dienos), /<span class="day__num">1<\/span> <span class="day__month">rugpjūčio<span class="day__month-word"> mėn\.<\/span><\/span>/);
});

test('priminimas rodomas tik išvežimo išvakarėse', () => {
  const d = lenta(false);
  // Artimiausias išvežimas – ketvirtadienį, gruodžio 31 d.
  assert.equal(isvezimoPriminimas(d, '2026-12-30'), 'Konteinerius išstumkite šį vakarą.');
  assert.equal(isvezimoPriminimas(d, '2026-12-31'), '', 'išvežimas šiandien');
  assert.equal(isvezimoPriminimas(d, '2026-12-29'), '', 'išvežimas poryt');
  assert.equal(isvezimoPriminimas({ ...d, priminimas: '' }, '2026-12-30'), '', 'priminimas neįrašytas');
  assert.equal(isvezimoPriminimas({ ...d, datos: {} }, '2026-12-30'), '', 'grafiko nėra');
  // Vežama ir šiandien, ir rytoj: sakinys – apie šiandieną, todėl priminimo nėra
  assert.equal(isvezimoPriminimas({ ...d, datos: { stiklas: ['2026-12-30', '2026-12-31'] } }, '2026-12-30'), '');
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

test('įrašytų duomenų pakanka nuo savaitės prieš kūrimą iki paskutinio žinomo išvežimo', () => {
  const kada = (sukurta: string, datos: IsvezimoDatos, dienos: string[]): boolean[] =>
    dienos.map((x) => pakanka(lenta(false, { datos, galioja: galiojimas(sukurta, datos) }), x));
  // Paskutinis 2027 m. išvežimas – gruodžio 30 d.; vakarykštė diena – kai lankytojo laikrodis vėluoja
  assert.deepEqual(kada('2026-12-28', visos, ['2026-12-27', '2026-12-28', '2027-12-30']), [true, true, true]);
  assert.deepEqual(kada('2026-12-28', visos, ['2026-12-20', '2026-12-21']), [false, true]);
  assert.deepEqual(kada('2026-12-28', visos, ['2027-12-31', '2028-02-01']), [false, false]);
  // Kitų metų grafikas dar nepaskelbtas: lenta rodoma ir po paskutinio išvežimo, kol puslapis nesenesnis nei dvi savaitės
  assert.deepEqual(kada('2027-01-04', tikMetu(2026), ['2027-01-04', '2027-01-18', '2027-01-19']), [true, true, false]);
  assert.deepEqual(kada('2027-01-04', {}, ['2027-01-18', '2027-01-19']), [true, false]);
  // Puslapis, sukurtas prieš 7, 8 ir 14 dienų (vienas savaitinis paleidimas praleistas), – kurią savaitės dieną bebūtų atidarytas
  for (let n = 0; n < 7; n++) {
    const sukurta = pridetiDienu('2027-01-04', n);
    assert.deepEqual(kada(sukurta, tikMetu(2026), [-8, -7, 7, 8, 14, 15].map((x) => pridetiDienu(sukurta, x))), [false, true, true, true, true, false], sukurta);
  }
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
