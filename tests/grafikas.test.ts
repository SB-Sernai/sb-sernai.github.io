/* Atliekų grafiko importas su įrašytais atsakymais – į tinklą niekada nesikreipiama */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import YAML from 'yaml';
import { atnaujinti } from '../scripts/atnaujinti-atlieku-grafika.mjs';

interface Atsakymas { status: boolean; return?: { min: string; max: string; dates: Record<string, 1> } }
interface Metai { metai: number; atnaujinta: string; saltinis: string; menesiai: Record<string, Record<string, string>> }
interface Rezultatas { busena: string; pakeitimai: string[]; klaidos: string[]; pastabos: string[]; failai: string[] }

const TIPAI: Record<string, string> = { komunalines: 'komunalines', plastikas_popietius: 'plastikas_popierius', stiklas: 'stiklas', zaliosios: 'zaliosios' };
const irasyti = (): Record<string, Atsakymas> => JSON.parse(readFileSync('tests/pavyzdziai/ziauku-k-2026-12-28.json', 'utf8'));
const katalogai: string[] = [];
after(() => { for (const k of katalogai) rmSync(k, { recursive: true, force: true }); });

interface Paruosta {
  katalogas: string;
  metai: (m: number) => Metai;
  rasyti: (m: number, t: Metai) => void;
  zyma: () => string | undefined;
  rasytiZyma: (data: string) => void;
}
function paruosti(): Paruosta {
  const katalogas = mkdtempSync(path.join(tmpdir(), 'sb-grafikas-'));
  katalogai.push(katalogas);
  // Ne tikras turinys: testai neturi priklausyti nuo to, ką įvedė administratorius
  cpSync('tests/pavyzdziai/turinys', katalogas, { recursive: true });
  cpSync('src/data/atlieku-rusys.yml', path.join(katalogas, 'data/atlieku-rusys.yml'));
  const kelias = (m: number): string => path.join(katalogas, `content/atlieku-grafikai/${m}.yml`);
  const zyma = path.join(katalogas, 'data/atlieku-patikra.yml');
  return {
    katalogas,
    metai: (m) => YAML.parse(readFileSync(kelias(m), 'utf8')),
    rasyti: (m, t) => writeFileSync(kelias(m), YAML.stringify(t)),
    zyma: () => (existsSync(zyma) ? YAML.parse(readFileSync(zyma, 'utf8')).patikrinta : undefined),
    rasytiZyma: (patikrinta) => writeFileSync(zyma, YAML.stringify({ patikrinta })),
  };
}

/** Netikras serveris: atsako įrašytais atsakymais ir užsirašo, ko jo klausta. Response – atsakymas ne JSON. */
function serveris(atsakymai: Record<string, Atsakymas | 'neveikia' | (() => Response)>): { fetch: typeof fetch; uzklausos: URLSearchParams[] } {
  const uzklausos: URLSearchParams[] = [];
  return {
    uzklausos,
    fetch: async (_adresas, nustatymai) => {
      const laukai = new URLSearchParams(String(nustatymai?.body));
      uzklausos.push(laukai);
      const a = atsakymai[TIPAI[laukai.get('type') ?? ''] ?? ''];
      if (a === 'neveikia') throw new Error('ryšio nėra');
      if (typeof a === 'function') return a();
      return new Response(JSON.stringify(a ?? { status: false }), { headers: { 'content-type': 'text/html' } });
    },
  };
}
const paleisti = (katalogas: string, siusti: typeof fetch, siandien = '2026-12-28'): Promise<Rezultatas> =>
  atnaujinti({ katalogas, siandien, fetch: siusti, pauze: 0 });

/** Failai, kuriuose dar nėra šaltinio duomenų: po vieną datą kiekvienai rūšiai. */
function seni(p: Paruosta, m: number): void {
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
  assert.deepEqual([r.busena, r.klaidos, r.pastabos], ['pavyko', [], []]);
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
  assert.deepEqual([r.busena, r.pakeitimai, r.klaidos, r.failai], ['pavyko', [], [], []]);
  assert.equal(readFileSync(path.join(p.katalogas, 'content/atlieku-grafikai/2027.yml'), 'utf8'), pries);
});

test('dviejų rūšių datos sutampa: abi įrašomos atskirai ir vienodai', async () => {
  const p = paruosti();
  seni(p, 2027);
  await paleisti(p.katalogas, serveris(irasyti()).fetch);
  for (const men of Object.values(p.metai(2027).menesiai)) assert.equal(men['komunalines'], men['plastikas_popierius']);
});

test('netinkamas atsakymas vienai rūšiai: ji paliekama, kitos klausiamos ir atnaujinamos', async () => {
  const p = paruosti();
  seni(p, 2027);
  const s = serveris({ ...irasyti(), stiklas: { status: false } });
  const r = await paleisti(p.katalogas, s.fetch, '2027-01-04');
  assert.equal(s.uzklausos.length, 4);
  assert.equal(r.busena, 'nepavyko');
  assert.equal(r.klaidos.length, 1);
  assert.match(r.klaidos[0] ?? '', /^Stiklas: /);
  assert.equal(p.metai(2027).menesiai['sausis']?.['stiklas'], '6');
  assert.notEqual(p.metai(2027).menesiai['sausis']?.['komunalines'], '5');
});

test('tuščias datų sąrašas neištrina turimų duomenų', async () => {
  const p = paruosti();
  const pries = p.metai(2027);
  const a = irasyti();
  const r = await paleisti(p.katalogas, serveris({ ...a, zaliosios: { status: true, return: { min: '2026-01-01', max: '2027-12-30', dates: {} } } }).fetch);
  assert.equal(r.busena, 'nepavyko');
  assert.match(r.klaidos.join(), /Žaliosios: šaltinis negrąžino nė vienos datos/);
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
  assert.equal(r.busena, 'nepavyko');
  assert.match(r.klaidos.join(), /Komunalinės, 2027 m\.: šaltinis grąžino 10 datų, o turėta 26/);
  assert.deepEqual(p.metai(2027), pries);
});

test('metai, kurių šaltinis nebegrąžina, lieka archyve', async () => {
  const p = paruosti();
  const pries = p.metai(2026);
  const a = irasyti();
  for (const x of Object.values(a)) for (const d of Object.keys(x.return?.dates ?? {})) if (d.startsWith('2026')) delete x.return?.dates[d];
  const r = await paleisti(p.katalogas, serveris(a).fetch, '2027-03-01');
  assert.deepEqual([r.busena, r.failai], ['pavyko', []]);
  assert.deepEqual(p.metai(2026), pries);
});

test('išjungtas automatinis atnaujinimas: jokių užklausų', async () => {
  const p = paruosti();
  const f = path.join(p.katalogas, 'data/atliekos.yml');
  writeFileSync(f, readFileSync(f, 'utf8').replace('automatinis_atnaujinimas: true', 'automatinis_atnaujinimas: false'));
  const s = serveris(irasyti());
  const r = await paleisti(p.katalogas, s.fetch);
  assert.equal(r.busena, 'isjungta');
  assert.equal(s.uzklausos.length, 0);
  assert.equal(p.zyma(), undefined);
});

test('neveikiantis šaltinis: iš viso 3 užklausos, kitų rūšių nebeklausiama, failai nepakinta', async () => {
  const neveikimas = {
    'nėra ryšio': 'neveikia' as const,
    'HTTP klaida': () => new Response('{"status":true}', { status: 503 }),
    'ne JSON': () => new Response('<h1>Vyksta darbai</h1>'),
    'ne toks JSON': () => new Response('{"error":"per daug užklausų"}'),
  };
  for (const [kaip, komunalines] of Object.entries(neveikimas)) {
    const p = paruosti();
    p.rasytiZyma('2026-11-02');
    const pries = p.metai(2027);
    const s = serveris({ ...irasyti(), komunalines });
    const r = await paleisti(p.katalogas, s.fetch);
    assert.equal(s.uzklausos.length, 3, kaip);
    assert.equal(r.busena, 'nepavyko', kaip);
    assert.match(r.klaidos.join('\n'), /^Komunalinės: šaltinis neveikia: .+\nPlastikas-popierius, Stiklas, Žaliosios: nebeklausta/, kaip);
    assert.deepEqual(p.metai(2027), pries);
    assert.equal(p.zyma(), '2026-11-02', 'nepavykus patikrai, jos data nekeičiama');
  }
});

test('šaltinis nustojo veikti įpusėjus: gauti duomenys pritaikomi, likusių rūšių nebeklausiama', async () => {
  const p = paruosti();
  seni(p, 2027);
  const s = serveris({ ...irasyti(), plastikas_popierius: 'neveikia' });
  const r = await paleisti(p.katalogas, s.fetch);
  assert.equal(s.uzklausos.length, 1 + 3);
  assert.equal(r.busena, 'nepavyko');
  assert.notEqual(p.metai(2027).menesiai['sausis']?.['komunalines'], '5');
  assert.equal(p.metai(2027).menesiai['sausis']?.['plastikas_popierius'], '5');
  assert.equal(p.zyma(), undefined);
});

/* Būsenos, kurios be jokio gedimo kartotųsi kas savaitę, nėra nesėkmė ----------------- */

/** Pašalina rūšies datas nuo nurodytos dienos – taip, kaip tai padarytų administratorius. */
function isvalyti(p: Paruosta, m: number, rusis: string, saltinis = 'rankinis'): void {
  const t = p.metai(m);
  for (const men of Object.values(t.menesiai)) men[rusis] = '';
  p.rasyti(m, { ...t, saltinis });
}
const TUSCIA: Atsakymas = { status: true, return: { min: '2026-01-01', max: '2027-12-30', dates: {} } };

test('nebevežama rūšis: ne klaida, jei ir svetainėje jos būsimų datų nėra', async () => {
  for (const stiklas of [{ status: false }, TUSCIA]) {
    const p = paruosti();
    isvalyti(p, 2027, 'stiklas');
    const pries2026 = p.metai(2026);
    const r = await paleisti(p.katalogas, serveris({ ...irasyti(), stiklas }).fetch);
    assert.deepEqual([r.busena, r.klaidos], ['pavyko', []]);
    assert.match(r.pastabos.join(), /^Stiklas: /);
    assert.equal(p.zyma(), '2026-12-28');
    assert.deepEqual(p.metai(2026), pries2026, 'praėjusios datos lieka');
    // Kol svetainėje yra būsimų datų, kurių šaltinis nebepatvirtina, – nesėkmė
    const q = paruosti();
    assert.equal((await paleisti(q.katalogas, serveris({ ...irasyti(), stiklas }).fetch)).busena, 'nepavyko');
  }
});

test('nerasta nė viena rūšis: neteisinga vietovė – nesėkmė, net jei būsimų datų nebėra', async () => {
  const p = paruosti();
  const r = await paleisti(p.katalogas, serveris({}).fetch, '2028-01-03');
  assert.equal(r.busena, 'nepavyko');
  assert.equal(r.klaidos.length, 4);
});

test('metų pradžioje šaltinis naujo grafiko dar nepaskelbė – ne nesėkmė', async () => {
  const p = paruosti();
  const r = await paleisti(p.katalogas, serveris({ komunalines: TUSCIA, plastikas_popierius: TUSCIA, stiklas: TUSCIA, zaliosios: TUSCIA }).fetch, '2028-01-03');
  assert.deepEqual([r.busena, r.failai], ['pavyko', []]);
});

test('iš anksto ranka suvestas kitų metų grafikas, kurio šaltinis dar neskelbia, – ne nesėkmė', async () => {
  const p = paruosti();
  const naujas = { ...p.metai(2027), metai: 2028, saltinis: 'rankinis' };
  p.rasyti(2028, naujas);
  const r = await paleisti(p.katalogas, serveris(irasyti()).fetch, '2027-12-20');
  assert.equal(r.busena, 'pavyko');
  assert.match(r.pastabos.join(), /2028 m\.: šaltinis grafiko dar neskelbia/);
  assert.deepEqual(p.metai(2028), naujas);
  // Tą patį grafiką anksčiau paskelbė pats šaltinis, o dabar jo nebėra – įtartina
  p.rasyti(2028, { ...naujas, saltinis: 'automatinis' });
  assert.equal((await paleisti(p.katalogas, serveris(irasyti()).fetch, '2027-12-20')).busena, 'nepavyko');
});

test('ranka išsaugotas, bet su šaltiniu sutampantis grafikas vėl tampa automatiniu', async () => {
  const p = paruosti();
  const t = p.metai(2027);
  p.rasyti(2027, { ...t, saltinis: 'rankinis' });
  const r = await paleisti(p.katalogas, serveris(irasyti()).fetch, '2027-01-04');
  assert.deepEqual([r.busena, r.failai], ['pavyko', ['2027']]);
  assert.deepEqual(p.metai(2027), { ...t, atnaujinta: '2027-01-04', saltinis: 'automatinis' });
  // Nepilnai patikrai to daryti negalima
  p.rasyti(2027, { ...t, saltinis: 'rankinis' });
  await paleisti(p.katalogas, serveris({ ...irasyti(), zaliosios: 'neveikia' }).fetch, '2027-01-11');
  assert.equal(p.metai(2027).saltinis, 'rankinis');
});

/* Žyma „Grafikas patikrintas …“ --------------------------------------------------------- */

test('patikros data įrašoma pasikeitus duomenims arba kai senesnė nei 28 dienos', async () => {
  const p = paruosti();
  const tikrinti = async (siandien: string): Promise<string | undefined> => {
    assert.equal((await paleisti(p.katalogas, serveris(irasyti()).fetch, siandien)).busena, 'pavyko');
    return p.zyma();
  };
  assert.equal(await tikrinti('2027-01-04'), '2027-01-04', 'pirmą kartą');
  assert.equal(await tikrinti('2027-01-11'), '2027-01-04');
  assert.equal(await tikrinti('2027-02-01'), '2027-01-04', 'lygiai 28 dienos');
  assert.equal(await tikrinti('2027-02-08'), '2027-02-08', '35 dienos');
  seni(p, 2027);
  assert.equal(await tikrinti('2027-02-15'), '2027-02-15', 'pasikeitė duomenys');
  p.rasytiZyma('vakar');
  assert.equal(await tikrinti('2027-02-22'), '2027-02-22', 'sugadinta data');
});

/* Pats skriptas, kaip jį paleidžia deploy.yml --------------------------------------------- */

async function skriptas(atsakyti: (tipas: string) => { kodas: number; turinys: string }): Promise<{ kodas: number | null; uzklausos: number; santrauka: string; isvestis: string }> {
  const p = paruosti();
  let uzklausos = 0;
  const s = createServer((uzklausa, atsakas) => {
    let laukai = '';
    uzklausa.on('data', (d) => { laukai += d; }).on('end', () => {
      uzklausos++;
      const { kodas, turinys } = atsakyti(new URLSearchParams(laukai).get('type') ?? '');
      atsakas.writeHead(kodas).end(turinys);
    });
  });
  await new Promise<void>((r) => { s.listen(0, '127.0.0.1', r); });
  const failas = (f: string): string => path.join(p.katalogas, f);
  for (const f of ['santrauka', 'isvestis']) writeFileSync(failas(f), '');
  const kodas = await new Promise<number | null>((r) => {
    spawn(process.execPath, ['scripts/atnaujinti-atlieku-grafika.mjs'], { env: {
      ...process.env, SB_TURINYS: p.katalogas, SB_GRAFIKO_ADRESAS: `http://127.0.0.1:${(s.address() as AddressInfo).port}/`,
      GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: failas('santrauka'), GITHUB_OUTPUT: failas('isvestis'),
    } }).on('exit', r);
  });
  s.closeAllConnections();
  s.close();
  return { kodas, uzklausos, santrauka: readFileSync(failas('santrauka'), 'utf8'), isvestis: readFileSync(failas('isvestis'), 'utf8') };
}

test('skripto išėjimo kodas, santrauka ir priežastys', async () => {
  const [gerai, blogai] = await Promise.all([
    skriptas((tipas) => ({ kodas: 200, turinys: JSON.stringify(irasyti()[TIPAI[tipas] ?? '']) })),
    skriptas(() => ({ kodas: 500, turinys: 'klaida' })),
  ]);
  assert.deepEqual([gerai.kodas, gerai.uzklausos], [0, 4]);
  assert.match(gerai.santrauka, /Patikra pavyko/);
  assert.deepEqual([blogai.kodas, blogai.uzklausos], [1, 3]);
  assert.match(blogai.santrauka, /Patikra nepavyko\./);
  assert.match(blogai.isvestis, /^klaidos<<(\S+)\n- Komunalinės: šaltinis neveikia: HTTP 500\n- Plastikas-popierius, .+\n\1\n$/);
});

test('netinkamo formato ar už ribų esančios datos atmetamos', async () => {
  const p = paruosti();
  const pries = p.metai(2027);
  const a = irasyti();
  a['stiklas'] = { status: true, return: { min: '2026-01-01', max: '2027-12-30', dates: { '2027-02-30': 1, '2027-03-05': 1 } } };
  const r = await paleisti(p.katalogas, serveris(a).fetch);
  assert.equal(r.busena, 'nepavyko');
  assert.match(r.klaidos.join(), /Stiklas: netinkamos datos: 2027-02-30/);
  assert.deepEqual(p.metai(2027), pries);
});
