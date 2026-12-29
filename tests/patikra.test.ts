/* Kada kreipiamasi į atliekų grafiko šaltinį ir kokia patikros data rodoma svetainėje */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import YAML from 'yaml';
import { arTikrinti } from '../scripts/ar-tikrinti-grafika.mjs';
import { grafikoData } from '../src/lib/atliekos.ts';

test('planinis ir ranka paleistas darbas grafiką tikrina visada, siuntimas – tik pasikeitus atliekos.yml', () => {
  assert.equal(arTikrinti({ ivykis: 'schedule' }).tikrinti, true);
  assert.equal(arTikrinti({ ivykis: 'workflow_dispatch' }).tikrinti, true);
  assert.equal(arTikrinti({ ivykis: 'push', pakeista: 'taip' }).tikrinti, true);
  for (const pakeista of ['ne', '']) {
    const r = arTikrinti({ ivykis: 'push', pakeista });
    assert.equal(r.tikrinti, false);
    assert.match(r.priezastis, /^Grafikas netikrinamas, nes /);
  }
});

test('bandant grafikas tikrinamas tik apsimetant, kad jis neveikia', () => {
  assert.equal(arTikrinti({ ivykis: 'workflow_dispatch', bandymas: 'ne' }).tikrinti, true);
  assert.equal(arTikrinti({ ivykis: 'workflow_dispatch', bandymas: 'grafikas neveikia' }).tikrinti, true);
  assert.equal(arTikrinti({ ivykis: 'workflow_dispatch', bandymas: 'talpa viršyta' }).tikrinti, false);
});

test('naktinis.yml: vienas paleidimas per savaitę, pirmadienį 00:10 Lietuvos laiku', () => {
  const planas: unknown = YAML.parse(readFileSync('.github/workflows/naktinis.yml', 'utf8')).on.schedule;
  assert.deepEqual(planas, [{ cron: '10 0 * * 1', timezone: 'Europe/Vilnius' }]);
});

test('šaltinio eilutės data: automatiniam grafikui – vėliausia patikra, ranka tvarkomam – duomenų data', () => {
  const automatinis = { automatinis: true, atnaujinta: '2027-01-04' };
  const rankinis = { automatinis: false, atnaujinta: '2027-03-01' };
  const patikrinta = '2027-02-08';
  const tikrinti = (g: Parameters<typeof grafikoData>[0], automatika = true, p: string | undefined = patikrinta): string => {
    const d = grafikoData(g, { automatika, patikrinta: p });
    return d ? `${d.etikete} ${d.data}` : '';
  };
  assert.equal(tikrinti([automatinis]), 'Grafikas patikrintas 2027-02-08');
  assert.equal(tikrinti([{ ...automatinis, atnaujinta: '2027-02-10' }]), 'Grafikas patikrintas 2027-02-10');
  assert.equal(grafikoData([automatinis], { automatika: true, patikrinta: undefined })?.data, '2027-01-04');
  assert.equal(tikrinti([automatinis, rankinis]), 'Grafikas patikrintas 2027-02-08', 'ranka pakeistų metų data – ne patikra');
  assert.equal(tikrinti([rankinis]), 'Duomenys atnaujinti 2027-03-01');
  assert.equal(tikrinti([automatinis], false), 'Duomenys atnaujinti 2027-01-04');
  assert.equal(tikrinti([{ automatinis: false, atnaujinta: undefined }]), '');
  assert.equal(tikrinti([]), '');
});
