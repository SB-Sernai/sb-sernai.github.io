/* Kada kreipiamasi į atliekų grafiko šaltinį ir kokia patikros data rodoma svetainėje */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import YAML from 'yaml';
import { PLANAS_BE_PATIKROS, PLANAS_SU_PATIKRA, arTikrinti } from '../scripts/ar-tikrinti-grafika.mjs';
import { grafikoData } from '../src/lib/atliekos.ts';

const PIRMADIENIS = '2027-01-04';
const ANTRADIENIS = '2027-01-05';

test('pagal planą grafikas tikrinamas tik pirmadienio paleidime, kad ir kiek jis vėluotų', () => {
  assert.equal(arTikrinti({ ivykis: 'schedule', planas: PLANAS_SU_PATIKRA, siandien: PIRMADIENIS }).tikrinti, true);
  assert.equal(arTikrinti({ ivykis: 'schedule', planas: PLANAS_SU_PATIKRA, siandien: ANTRADIENIS }).tikrinti, true);
  const kita = arTikrinti({ ivykis: 'schedule', planas: PLANAS_BE_PATIKROS, siandien: ANTRADIENIS });
  assert.equal(kita.tikrinti, false);
  assert.match(kita.priezastis, /^Šiąnakt grafikas netikrinamas\. Tikrinama kartą per savaitę, pirmadienio naktį\.$/);
  assert.equal(arTikrinti({ ivykis: 'schedule', planas: PLANAS_BE_PATIKROS, siandien: PIRMADIENIS }).tikrinti, false);
});

test('neatpažinus plano eilutės, lemia savaitės diena Lietuvoje', () => {
  for (const planas of ['', 'kitokia']) {
    assert.equal(arTikrinti({ ivykis: 'schedule', planas, siandien: PIRMADIENIS }).tikrinti, true);
    assert.equal(arTikrinti({ ivykis: 'schedule', planas, siandien: ANTRADIENIS }).tikrinti, false);
  }
});

test('ranka paleistas darbas grafiką tikrina visada, siuntimas – tik pasikeitus atliekos.yml', () => {
  assert.equal(arTikrinti({ ivykis: 'workflow_dispatch', siandien: ANTRADIENIS }).tikrinti, true);
  assert.equal(arTikrinti({ ivykis: 'push', pakeista: 'taip', siandien: ANTRADIENIS }).tikrinti, true);
  for (const pakeista of ['ne', '']) {
    const r = arTikrinti({ ivykis: 'push', pakeista, siandien: PIRMADIENIS });
    assert.equal(r.tikrinti, false);
    assert.match(r.priezastis, /^Grafikas netikrinamas, nes /);
  }
});

test('naktinis.yml: kiekvieną naktį vienas paleidimas Lietuvos laiku, eilutės sutampa su skriptu', () => {
  const planas: { cron: string; timezone: string }[] = YAML.parse(readFileSync('.github/workflows/naktinis.yml', 'utf8')).on.schedule;
  assert.deepEqual(planas.map((p) => p.cron), [PLANAS_SU_PATIKRA, PLANAS_BE_PATIKROS]);
  for (const p of planas) assert.equal(p.timezone, 'Europe/Vilnius');
  const dienos = planas.flatMap((p) => (p.cron.split(' ')[4] ?? '').split(',')).flatMap((d) => {
    const [nuo = 0, iki = nuo] = d.split('-').map(Number);
    return Array.from({ length: iki - nuo + 1 }, (_, i) => nuo + i);
  });
  assert.deepEqual(dienos.sort(), [0, 1, 2, 3, 4, 5, 6]);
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
