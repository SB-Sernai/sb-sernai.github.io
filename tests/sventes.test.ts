/* Švenčių dienos ir jų vieta savaitės lentoje */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pridetiDienu, savaitesDiena } from '../src/lib/datos.ts';
import { galiojimas, savaite, savaitesHtml, type Diena, type LentosDuomenys } from '../src/lib/savaite.ts';
import { sventes, velykos } from '../src/lib/sventes.ts';

/** Kur žodį galima kelti į kitą eilutę, rodo nematomas ženklas. */
const be = (t: string): string => t.replaceAll('\u00ad', '');
const metuSventes = (metai: number): string[] => {
  const visos: string[] = [];
  for (let d = `${metai}-01-01`; d.startsWith(`${metai}-`); d = pridetiDienu(d, 1)) visos.push(...sventes(d).map((s) => `${d.slice(5)} ${be(s)}`));
  return visos;
};
const lenta = (papildomai: Partial<LentosDuomenys> = {}): LentosDuomenys =>
  ({ galioja: galiojimas('2026-12-28', {}), rusys: [], datos: {}, priminimas: '', vanduo: { sezonas: false, pastaba: '', dienos: [] }, renginiai: [], ...papildomai });
const raudonos = (dienos: Diena[]): number[] => dienos.filter((d) => d.raudona).map((d) => d.numeris);

test('Velykų sekmadienis pagal vakarietiškąją tradiciją', () => {
  // Datos sutikrintos su nepriklausomomis lentelėmis; 2038 m. – vėliausia galima diena, 2076 m. – skaičiavimo išimtis
  for (const d of ['2026-04-05', '2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2038-04-25', '2076-04-19']) assert.equal(velykos(Number(d.slice(0, 4))), d);
  for (let m = 2026; m <= 2126; m++) assert.equal(savaitesDiena(velykos(m)), 6, String(m));
});

test('visos 16 švenčių dienų 2027 metais', () => {
  assert.deepEqual(metuSventes(2027), [
    '01-01 Naujieji metai', '02-16 Valstybės atkūrimo diena', '03-11 Nepriklausomybės atkūrimo diena', '03-28 Velykos', '03-29 Antroji Velykų diena',
    '05-01 Tarptautinė darbo diena', '05-02 Motinos diena', '06-06 Tėvo diena', '06-24 Rasos ir Joninės', '07-06 Valstybės diena', '08-15 Žolinė',
    '11-01 Visų Šventųjų diena', '11-02 Vėlinės', '12-24 Kūčios', '12-25 Kalėdos', '12-26 Antroji Kalėdų diena',
  ]);
  for (let m = 2026; m <= 2060; m++) assert.equal(metuSventes(m).length, 16, String(m));
  assert.deepEqual(sventes('2027-01-13'), []);
});

test('Motinos ir Tėvo diena – pirmasis gegužės ir birželio sekmadienis', () => {
  for (const d of ['2026-05-03', '2028-05-07', '2033-05-01']) assert.ok(sventes(d).includes('Motinos diena'), d);
  for (const d of ['2026-06-07', '2025-06-01', '2031-06-01']) assert.deepEqual(sventes(d), ['Tėvo diena'], d);
  for (const d of ['2026-05-10', '2028-04-30', '2026-06-14', '2026-05-31']) assert.deepEqual(sventes(d), [], d);
});

test('dvi šventės tą pačią dieną rodomos abi', () => {
  assert.deepEqual(sventes('2033-05-01'), ['Tarptautinė darbo diena', 'Motinos diena']);
  const html = savaitesHtml(savaite(lenta(), '2033-05-01').dienos);
  assert.match(html, /<ul class="day__items"><li class="day__holiday">Tarptautinė darbo diena<\/li><li class="day__holiday">Motinos diena<\/li><\/ul>/);
});

test('2026-12-29–2027-01-04: penktadienis – Naujieji metai, sekmadienis raudonas', () => {
  const { dienos, rami } = savaite(lenta(), '2026-12-29');
  assert.equal(rami, true, 'šventė ramios savaitės nekeičia');
  assert.deepEqual([dienos[0]?.data, dienos[6]?.data], ['2026-12-29', '2027-01-04']);
  assert.deepEqual(raudonos(dienos), [1, 3]);
  assert.deepEqual(dienos.map((d) => d.sventes), [[], [], [], ['Naujieji metai'], [], [], []]);
  const langeliai = savaitesHtml(dienos).split(/(?=<li class="day[ "])/);
  assert.match(langeliai[3] ?? '', /^<li class="day is-holiday">.*>penktadienis<.*<span class="day__num">1<\/span> <span class="day__month">sausio<span class="day__month-word"> mėn\.<\/span><\/span>.*<li class="day__holiday">Naujieji metai<\/li>/);
  // Paprastą sekmadienį – tik raudonas pavadinimas ir skaičius
  assert.match(langeliai[5] ?? '', /^<li class="day is-holiday"><div class="day__head">.*<\/div><\/li>$/);
  assert.equal(savaitesHtml(dienos).match(/<ul/g)?.length, 1);
});

test('2027-12-24–30: trys šventės iš eilės, viena jų sekmadienį', () => {
  const { dienos } = savaite(lenta(), '2027-12-24');
  assert.deepEqual(raudonos(dienos), [24, 25, 26]);
  assert.deepEqual(dienos.flatMap((d) => d.sventes), ['Kūčios', 'Kalėdos', 'Antroji Kalėdų diena']);
  assert.match(savaitesHtml(dienos), /^<li class="day is-today is-holiday" aria-current="date">.*<li class="day is-holiday">.*<li class="day is-holiday">/);
});

test('šventė – pirma langelio eilutė, virš vandens, atliekų ir renginių', () => {
  const html = savaitesHtml(savaite(lenta({
    rusys: [{ id: 'stiklas', zymoje: 'Stiklas' }], datos: { stiklas: ['2027-06-24'] }, vanduo: { sezonas: true, pastaba: '', dienos: Array<string>(7).fill('10–12 val.') },
    renginiai: [{ data: '2027-06-24', pavadinimas: 'Susirinkimas', nuoroda: '/renginiai/x/', laikas: '18:00', vieta: 'Namelis' }],
  }), '2027-06-24').dienos);
  const vietos = ['Rasos ir Joninės</li>', 'chip--water', 'Stiklas</li>', 'chip--event'].map((z) => html.indexOf(z, html.indexOf('is-today')));
  assert.ok(vietos[0]! > 0 && vietos.every((v, i) => i === 0 || v > vietos[i - 1]!), String(vietos));
});

test('„Šiandien“ ir mėnesio pavadinimas niekada nerodomi kartu', () => {
  for (const d of ['2027-01-01', '2026-12-28', '2027-02-01', '2026-12-30']) {
    for (const langelis of savaitesHtml(savaite(lenta(), d).dienos).split(/(?=<li class="day[ "])/)) {
      assert.ok(!(langelis.includes('day__flag') && langelis.includes('day__month')), d);
      if (langelis.includes('is-today')) assert.match(langelis, /day__flag">Šiandien</, d);
    }
  }
});
