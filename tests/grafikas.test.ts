/* Atliekų grafiko importas su įrašytais atsakymais – į tinklą niekada nesikreipiama */
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import YAML from 'yaml';
import { atnaujinti } from '../scripts/atnaujinti-atlieku-grafika.mjs';

interface Atsakymas { status: boolean; return?: { min: string; max: string; dates: Record<string, 1> } }
interface Metai { metai: number; atnaujinta: string; saltinis: string; menesiai: Record<string, Record<string, string>> }
interface Rezultatas { isjungta: boolean; pakeitimai: string[]; ispejimai: string[]; failai: string[] }

const TIPAI: Record<string, string> = { komunalines: 'komunalines', plastikas_popietius: 'plastikas_popierius', stiklas: 'stiklas', zaliosios: 'zaliosios' };
const irasyti = (): Record<string, Atsakymas> => JSON.parse(readFileSync('tests/pavyzdziai/ziauku-k-2026-12-28.json', 'utf8'));
const katalogai: string[] = [];
after(() => { for (const k of katalogai) rmSync(k, { recursive: true, force: true }); });

function paruosti(): { katalogas: string; metai: (m: number) => Metai; rasyti: (m: number, t: Metai) => void } {
  const katalogas = mkdtempSync(path.join(tmpdir(), 'sb-grafikas-'));
  katalogai.push(katalogas);
  // Ne tikras turinys: testai neturi priklausyti nuo to, ką įvedė administratorius
  cpSync('tests/pavyzdziai/turinys', katalogas, { recursive: true });
  cpSync('src/data/atlieku-rusys.yml', path.join(katalogas, 'data/atlieku-rusys.yml'));
  const kelias = (m: number): string => path.join(katalogas, `content/atlieku-grafikai/${m}.yml`);
  return { katalogas, metai: (m) => YAML.parse(readFileSync(kelias(m), 'utf8')), rasyti: (m, t) => writeFileSync(kelias(m), YAML.stringify(t)) };
}

/** Netikras serveris: atsako įrašytais atsakymais ir užsirašo, ko jo klausta. */
function serveris(atsakymai: Record<string, Atsakymas | 'neveikia'>): { fetch: typeof fetch; uzklausos: URLSearchParams[] } {
  const uzklausos: URLSearchParams[] = [];
  return {
    uzklausos,
    fetch: async (_adresas, nustatymai) => {
      const laukai = new URLSearchParams(String(nustatymai?.body));
      uzklausos.push(laukai);
      const a = atsakymai[TIPAI[laukai.get('type') ?? ''] ?? ''];
      if (a === 'neveikia') throw new Error('ryšio nėra');
      return new Response(JSON.stringify(a ?? { status: false }), { headers: { 'content-type': 'text/html' } });
    },
  };
}
const paleisti = (katalogas: string, siusti: typeof fetch, siandien = '2026-12-28'): Promise<Rezultatas> =>
  atnaujinti({ katalogas, siandien, fetch: siusti, pauze: 0 });

/** Failai, kuriuose dar nėra šaltinio duomenų: po vieną datą kiekvienai rūšiai. */
function seni(p: ReturnType<typeof paruosti>, m: number): void {
  const t = p.metai(m);
  for (const men of Object.values(t.menesiai)) for (const r of Object.keys(men)) men[r] = '';
  t.menesiai['sausis'] = { komunalines: '5', plastikas_popierius: '5', stiklas: '6', zaliosios: '' };
  p.rasyti(m, { ...t, atnaujinta: '2026-01-01', saltinis: 'rankinis' });
}

test('įprastas atvejis: atnaujinami abiejų metų failai, siunčiama po vieną užklausą', async () => {
  const p = paruosti();
  const laukiama = p.metai(2027).menesiai;
  seni(p, 2026); seni(p, 2027);
  const s = serveris(irasyti());
  const r = await paleisti(p.katalogas, s.fetch);
  assert.deepEqual(r.ispejimai, []);
  assert.deepEqual(r.failai, ['2026', '2027']);
  assert.deepEqual(p.metai(2027).menesiai, laukiama);
  assert.equal(p.metai(2027).saltinis, 'automatinis');
  assert.equal(p.metai(2027).atnaujinta, '2026-12-28');
  assert.equal(s.uzklausos.length, 4);
  assert.deepEqual(Object.fromEntries(s.uzklausos[1] ?? []), { action: 'getDataAll', module: 'Atliekos', lang: 'lt', location: 'Žiaukų k.', type: 'plastikas_popietius' });
});

test('duomenims nepasikeitus failai neliečiami', async () => {
  const p = paruosti();
  const pries = readFileSync(path.join(p.katalogas, 'content/atlieku-grafikai/2027.yml'), 'utf8');
  const r = await paleisti(p.katalogas, serveris(irasyti()).fetch, '2027-01-02');
  assert.deepEqual([r.pakeitimai, r.ispejimai, r.failai], [[], [], []]);
  assert.equal(readFileSync(path.join(p.katalogas, 'content/atlieku-grafikai/2027.yml'), 'utf8'), pries);
});

test('dviejų rūšių datos sutampa: abi įrašomos atskirai ir vienodai', async () => {
  const p = paruosti();
  seni(p, 2027);
  await paleisti(p.katalogas, serveris(irasyti()).fetch);
  for (const men of Object.values(p.metai(2027).menesiai)) assert.equal(men['komunalines'], men['plastikas_popierius']);
});

test('status:false vienai rūšiai: ji paliekama, kitos atnaujinamos', async () => {
  const p = paruosti();
  seni(p, 2027);
  const r = await paleisti(p.katalogas, serveris({ ...irasyti(), stiklas: { status: false } }).fetch);
  assert.equal(r.ispejimai.length, 1);
  assert.match(r.ispejimai[0] ?? '', /^Stiklas: /);
  assert.equal(p.metai(2027).menesiai['sausis']?.['stiklas'], '6');
  assert.notEqual(p.metai(2027).menesiai['sausis']?.['komunalines'], '5');
});

test('tuščias datų sąrašas neištrina turimų duomenų', async () => {
  const p = paruosti();
  const pries = p.metai(2027);
  const a = irasyti();
  const r = await paleisti(p.katalogas, serveris({ ...a, zaliosios: { status: true, return: { min: '2026-01-01', max: '2027-12-30', dates: {} } } }).fetch);
  assert.match(r.ispejimai.join(), /Žaliosios: šaltinis negrąžino nė vienos datos/);
  assert.deepEqual(p.metai(2027), pries);
});

test('perpus sumažėjęs datų skaičius neperrašo turimų duomenų', async () => {
  const p = paruosti();
  const pries = p.metai(2027);
  const a = irasyti();
  const kom = a['komunalines']?.return;
  assert.ok(kom);
  const m2027 = Object.keys(kom.dates).filter((d) => d.startsWith('2027')).sort();
  for (const d of m2027.slice(10)) delete kom.dates[d];
  const r = await paleisti(p.katalogas, serveris(a).fetch);
  assert.match(r.ispejimai.join(), /Komunalinės, 2027 m\.: šaltinis grąžino 10 datų, o turėta 26/);
  assert.deepEqual(p.metai(2027), pries);
});

test('metai, kurių šaltinis nebegrąžina, lieka archyve', async () => {
  const p = paruosti();
  const pries = p.metai(2026);
  const a = irasyti();
  for (const x of Object.values(a)) for (const d of Object.keys(x.return?.dates ?? {})) if (d.startsWith('2026')) delete x.return?.dates[d];
  const r = await paleisti(p.katalogas, serveris(a).fetch, '2027-03-01');
  assert.deepEqual([r.ispejimai, r.failai], [[], []]);
  assert.deepEqual(p.metai(2026), pries);
});

test('išjungtas automatinis atnaujinimas: jokių užklausų', async () => {
  const p = paruosti();
  const f = path.join(p.katalogas, 'data/atliekos.yml');
  writeFileSync(f, readFileSync(f, 'utf8').replace('automatinis_atnaujinimas: true', 'automatinis_atnaujinimas: false'));
  const s = serveris(irasyti());
  const r = await paleisti(p.katalogas, s.fetch);
  assert.ok(r.isjungta);
  assert.equal(s.uzklausos.length, 0);
});

test('neveikiantis puslapis: po 3 bandymus kiekvienai rūšiai, failai nepakinta', async () => {
  const p = paruosti();
  const pries = p.metai(2027);
  const s = serveris({ komunalines: 'neveikia', plastikas_popierius: 'neveikia', stiklas: 'neveikia', zaliosios: 'neveikia' });
  const r = await paleisti(p.katalogas, s.fetch);
  assert.equal(s.uzklausos.length, 12);
  assert.equal(r.ispejimai.length, 4);
  assert.deepEqual(p.metai(2027), pries);
});

test('netinkamo formato ar už ribų esančios datos atmetamos', async () => {
  const p = paruosti();
  const pries = p.metai(2027);
  const a = irasyti();
  a['stiklas'] = { status: true, return: { min: '2026-01-01', max: '2027-12-30', dates: { '2027-02-30': 1, '2027-03-05': 1 } } };
  const r = await paleisti(p.katalogas, serveris(a).fetch);
  assert.match(r.ispejimai.join(), /Stiklas: netinkamos datos: 2027-02-30/);
  assert.deepEqual(p.metai(2027), pries);
});
