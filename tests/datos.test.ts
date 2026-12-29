import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arData, dienaKada, ilgaData, metaiMenuo, pirmadienis, pridetiDienu, savaitesDiena, siandienLietuvoje } from '../src/lib/datos.ts';
import { failoDydis, istrauka, nuotrauku, tarpai } from '../src/lib/tekstas.ts';
import { telefonas } from '../src/lib/telefonas.ts';

test('„šiandien“ skaičiuojama Lietuvos laiku ir vasarą, ir žiemą', () => {
  assert.equal(siandienLietuvoje(new Date('2026-07-26T20:59:00Z')), '2026-07-26');
  assert.equal(siandienLietuvoje(new Date('2026-07-26T21:10:00Z')), '2026-07-27');
  assert.equal(siandienLietuvoje(new Date('2026-12-27T21:10:00Z')), '2026-12-27');
  assert.equal(siandienLietuvoje(new Date('2026-12-27T22:10:00Z')), '2026-12-28');
});

test('datų veiksmai per mėnesių, metų ir laiko persukimo ribas', () => {
  assert.equal(pridetiDienu('2026-12-31', 1), '2027-01-01');
  assert.equal(pridetiDienu('2028-02-28', 1), '2028-02-29');
  assert.equal(pridetiDienu('2026-03-28', 2), '2026-03-30');
  assert.equal(pridetiDienu('2026-10-24', 2), '2026-10-26');
  assert.equal(savaitesDiena('2026-07-27'), 0);
  assert.equal(savaitesDiena('2027-01-03'), 6);
  assert.equal(pirmadienis('2027-01-03'), '2026-12-28');
  assert.equal(pirmadienis('2026-12-28'), '2026-12-28');
  assert.ok(arData('2028-02-29'));
  assert.ok(!arData('2027-02-29'));
  assert.ok(!arData('2027-1-5'));
});

test('lietuviški datų užrašai', () => {
  assert.equal(ilgaData('2026-09-14'), '2026\u00a0m. rugsėjo 14\u00a0d.');
  assert.equal(metaiMenuo('2026-09-01'), '2026\u00a0m. rugsėjis');
  assert.equal(dienaKada('2026-12-31'), 'ketvirtadienį');
});

test('telefonų numeriai', () => {
  for (const [ivestas, rodomas] of [
    ['0 646 92112', '+370 646 92112'], ['+370 646 92112', '+370 646 92112'], ['8 646 92112', '+370 646 92112'],
    ['064692112', '+370 646 92112'], ['8-646-92112', '+370 646 92112'], ['00370 646 92 112', '+370 646 92112'],
    ['0 46 123456', '+370 46 123456'], ['(8 46) 12 34 56', '+370 46 123456'], ['0 5 212 3456', '+370 5 2123456'], ['0 445 12345', '+370 445 12345'],
    ['Tel. 0 646 92112', '+370 646 92112'],
  ] as const) assert.deepEqual(telefonas(ivestas), { rodomas, nuoroda: `tel:${rodomas.replaceAll(' ', '')}` }, ivestas);
  // Neatpažintas numeris rodomas toks, koks įvestas
  for (const n of ['112', '+371 2612 3456', '0 646 92112 (po 18 val.)', 'telefono nėra']) assert.deepEqual(telefonas(` ${n} `), { rodomas: n, nuoroda: null }, n);
});

test('tekstai', () => {
  assert.equal(nuotrauku(1), '1 nuotrauka');
  assert.equal(nuotrauku(2), '2 nuotraukos');
  assert.equal(nuotrauku(11), '11 nuotraukų');
  assert.equal(nuotrauku(21), '21 nuotrauka');
  assert.match(failoDydis(1_572_864), /^1,5\sMB$/);
  const t = istrauka(`## Antraštė\n\n**Pirmas** [sakinys](https://pvz.lt). ${'žodis '.repeat(80)}`, 60);
  assert.ok(t.length <= 61 && t.endsWith('…') && !/[*\[\]#]/.test(t), t);
});

test('datos ir brūkšniai neskaidomi per eilutes', () => {
  assert.equal(tarpai('Rugsėjo 14 d. – pabaiga, 8–10 val.'), 'Rugsėjo 14\u00a0d.\u00a0– pabaiga, 8–10\u00a0val.');
  assert.equal(tarpai('Yra 3 dienos ir 2 mažos'), 'Yra 3 dienos ir 2 mažos');
});
