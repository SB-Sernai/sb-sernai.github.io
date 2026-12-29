/* Ar svetainė susikuria su neužpildytu, nepilnu ir klaidingu turiniu */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { kurti as kurtiSvetaine } from './kurti.mjs';

async function kurti(rusis: 'pilnas' | 'tuscias', aplinka: Record<string, string>): Promise<{ isvestis: string; puslapis: (k: string) => string }> {
  const { isvestis } = await kurtiSvetaine(rusis, rusis, aplinka);
  await promisify(execFile)(process.execPath, ['scripts/tikrinti-nuorodas.mjs', `.bandymai/${rusis}`]);
  return { isvestis, puslapis: (k) => readFileSync(`.bandymai/${rusis}/${k}index.html`, 'utf8') };
}

const ATSARGINIS = /Savaitės lenta rodoma įjungus „JavaScript“\. Atliekų išvežimo ir vandens tiekimo grafikai\u00a0– puslapyje <a href="\/tvarkarasciai\/">Tvarkaraščiai<\/a>\./;

/** HTML be skriptų – tai, ką mato lankytojas be „JavaScript“. */
const beSkriptu = (html: string): string => html.replace(/<script[\s\S]*?<\/script>/g, '');

/** Kuri diena šiandien, sukurtame HTML neturi būti teigiama niekur: puslapis gali būti atidarytas ir po savaitės. */
function beDienos(puslapis: (k: string) => string): void {
  assert.match(puslapis(''), ATSARGINIS);
  for (const k of ['', 'tvarkarasciai/']) {
    assert.equal(/is-now|is-next|is-today|is-past|aria-current="date"|class="day"|Šiandien,|Rytoj/.exec(beSkriptu(puslapis(k)))?.[0], undefined, k);
  }
  for (const z of ['data-siandien', 'data-isvezimas', 'data-priminimas', 'data-vanduo', 'data-savaite']) assert.match(puslapis(''), new RegExp(` ${z}[^>]*></`), z);
}

test('tuščias turinys: visur rodomos tuščios būsenos', async () => {
  const { isvestis, puslapis } = await kurti('tuscias', { SIANDIEN: '2027-01-18' });
  assert.doesNotMatch(isvestis, /\[WARN\]|\[turinys\]/);
  assert.match(puslapis(''), /Naujienų dar nėra\./);
  beDienos(puslapis);
  assert.match(puslapis('renginiai/'), /Artimiausių renginių kol kas nenumatyta\./);
  assert.match(puslapis('dokumentai/'), /Dokumentų dar nėra\./);
  assert.match(puslapis('galerija/'), /Nuotraukų dar nėra\./);
  assert.match(beSkriptu(puslapis('tvarkarasciai/')), /Vėlesnis grafikas dar nepaskelbtas/);
  for (const k of ['', 'kontaktai/', 'tvarkarasciai/']) assert.doesNotMatch(beSkriptu(puslapis(k)), /undefined|null|NaN|\[object/);
});

test('pilnas turinys: klaidingi įrašai praleidžiami su įspėjimu, kiti rodomi', async () => {
  const { isvestis, puslapis } = await kurti('pilnas', { SIANDIEN: '2026-07-27', SEZONAS: 'taip' });
  for (const z of ['be-pavadinimo', 'nera.pdf', 'nera.jpg', 'tuscias', 'puslapiai/kontaktai']) assert.ok(isvestis.includes(z), `turi įspėti: ${z}`);
  beDienos(puslapis);
  assert.match(puslapis(''), /class="alert"/);
  assert.match(puslapis('naujienos/'), /Puslapis 1 iš 3/);
  assert.match(puslapis('naujienos/'), /tag--fb/);
  assert.match(puslapis('naujienos/2026-07-24-facebook/'), /Žiūrėti „Facebook“/);
  const n = puslapis('naujienos/2026-07-25-visi-laukai/');
  assert.match(n, /Bandomasis priedas/);
  assert.doesNotMatch(n, /Dingęs priedas|nera\.jpg/);
  assert.match(n, /srcset="[^"]+\.webp/);
  assert.doesNotMatch(puslapis('dokumentai/'), /Dokumentas be failo/);
  assert.match(puslapis('kontaktai/'), /id="rekvizitai"/);
  assert.match(puslapis(''), /"priminimas":"Bandomasis priminimas išvakarėms\."/);
  // Sezono metu vandens grafikas neprislopintas
  assert.doesNotMatch(puslapis('tvarkarasciai/'), /Grafikas galioja laistymo sezono metu|is-off/);
  // Meniu: „Pradžia“ aktyvi tik pradžios puslapyje, straipsnyje – jo skyrius
  const aktyvus = (k: string): string[] => [...puslapis(k).matchAll(/aria-current="(\w+)">([^<]+)</g)].map((m) => `${m[2]} ${m[1]}`);
  assert.deepEqual([aktyvus(''), aktyvus('naujienos/'), aktyvus('naujienos/2026-07-25-visi-laukai/')], [['Pradžia page'], ['Naujienos page'], ['Naujienos true']]);
  assert.match(puslapis('galerija/2026-06-01-piesiniai/'), /\.svg/);
  assert.ok(!existsSync('.bandymai/pilnas/galerija/2026-07-01-tuscias'));

  // Patikros data – po lentele ir abiejų metų spausdinamuose lapuose; antros datos nėra
  const t = puslapis('tvarkarasciai/');
  assert.match(t, /vietovė – Žiaukų k\. Grafikas patikrintas <time datetime="2027-01-04"[^>]*>2027-01-04<\/time>\./);
  assert.equal(t.match(/vietovė – Žiaukų k\. Grafikas patikrintas 2027-01-04\.</g)?.length, 2);
  assert.doesNotMatch(t, /Duomenys atnaujinti/);

  // Publikuojami tik tie įkelti failai, į kuriuos nurodo puslapiai: sąrašas, priedas, nuoroda tekste
  assert.deepEqual(readdirSync('.bandymai/pilnas/dokumentai', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name).sort(), [
    'Priedas Nr. 2 (Šernai & Ko).PDF', 'index.html', 'is-teksto.pdf', 'istatai.pdf', 'prasymas.pdf', 'protokolas.pdf',
  ]);
  const pranesimas = isvestis.split('\n').find((e) => e.includes('Nepublikuojami failai')) ?? '';
  for (const f of ['istrintos-naujienos.pdf', 'Istatai.PDF.pdf', 'nepublikuojamo.pdf', 'senas/likęs 100%']) assert.ok(pranesimas.includes(f), `turi pranešti: ${f}`);
  assert.match(n, /href="\/dokumentai\/Priedas%20Nr\.%202%20\(%C5%A0ernai%20(?:&amp;|&#38;|&)%20Ko\)\.PDF"/);
});
