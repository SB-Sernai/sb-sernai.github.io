/* Sudaro bandomąjį svetainės turinį kataloge .bandymai/ (į repozitoriją jis nepatenka):
   tikras turinys + tai, ko jame dar nėra – daug naujienų, svarbus pranešimas, priedai,
   dokumentai, albumas su nuotraukomis, nepilni ir klaidingi įrašai. */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import YAML from 'yaml';

const PDF = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%${'x'.repeat(180_000)}\n%%EOF\n`;

/** @param {'pilnas' | 'tuscias'} rusis
    @param {string} vardas – katalogo vardas, kad vienu metu vykdomi testai vienas kitam netrukdytų */
export async function paruostiTurini(rusis, vardas = rusis) {
  const saknis = path.resolve('.bandymai', `turinys-${vardas}`);
  const viesas = path.resolve('.bandymai', `viesas-${vardas}`);
  for (const k of [saknis, viesas]) rmSync(k, { recursive: true, force: true });
  cpSync('public', viesas, { recursive: true });
  cpSync('src/data', path.join(saknis, 'data'), { recursive: true });
  for (const k of ['naujienos', 'renginiai', 'dokumentai', 'albumai', 'atlieku-grafikai', 'puslapiai']) {
    mkdirSync(path.join(saknis, 'content', k, 'nuotraukos'), { recursive: true });
  }
  mkdirSync(path.join(viesas, 'dokumentai'), { recursive: true });
  const rasyti = (f, duomenys, tekstas) => writeFileSync(
    path.join(saknis, f), tekstas === undefined ? YAML.stringify(duomenys) : `---\n${YAML.stringify(duomenys)}---\n${tekstas}\n`,
  );

  if (rusis === 'tuscias') {
    // Viskas neužpildyta: svetainė vis tiek turi susikurti ir parodyti tuščias būsenas
    rasyti('data/kontaktai.yml', { asmenys: [], valdyba: null, adresas: '' });
    rasyti('data/vanduo.yml', { sezonas_vyksta: true });
    rasyti('data/atliekos.yml', { automatinis_atnaujinimas: false });
    rasyti('data/svetaine.yml', { facebook_rodyti: false });
    return { SB_TURINYS: saknis, SB_VIESAS: viesas };
  }

  cpSync('src/content', path.join(saknis, 'content'), { recursive: true });
  const foto = async (f, w, h, spalva) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${spalva}"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 3}" fill="#f2b807"/><path d="M0 ${h}L${w / 3} ${h / 2}L${w / 1.5} ${h}Z" fill="#1b4d3a"/></svg>`;
    await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toFile(path.join(saknis, 'content', f));
  };
  await Promise.all([
    foto('naujienos/nuotraukos/bandymas.jpg', 1600, 1067, '#8ab6cc'),
    foto('albumai/nuotraukos/gulscia.jpg', 2000, 1333, '#8ab6cc'),
    foto('albumai/nuotraukos/stacia.jpg', 1333, 2000, '#c9d8b6'),
    foto('albumai/nuotraukos/maza.jpg', 500, 375, '#d9c3a3'),
    foto('albumai/nuotraukos/kvadratas.jpg', 1200, 1200, '#b7c7d9'),
    foto('albumai/nuotraukos/plati.jpg', 2000, 900, '#dcd3e6'),
  ]);
  for (const f of ['protokolas.pdf', 'istatai.pdf', 'prasymas.pdf']) writeFileSync(path.join(viesas, 'dokumentai', f), PDF);

  const pastraipa = 'Čia bandomasis tekstas, skirtas patikrinti, kaip puslapyje atrodo įprasto ilgio pastraipa su lietuviškomis raidėmis ą, č, ę, ė, į, š, ų, ū, ž.';
  for (let i = 1; i <= 22; i++) {
    rasyti(`content/naujienos/2026-05-${String(i).padStart(2, '0')}-bandymas-${i}.md`, { pavadinimas: `Bandomoji naujiena nr. ${i}`, data: `2026-05-${String(i).padStart(2, '0')}`, svarbu: false, saltinis: 'svetaine' }, pastraipa);
  }
  rasyti('content/naujienos/2026-07-25-visi-laukai.md', {
    pavadinimas: 'Bandomasis svarbus pranešimas: kelio remontas prie bendrijos įvažiavimo', data: '2026-07-25', svarbu: true, svarbu_iki: '2099-01-01',
    nuotrauka: './nuotraukos/bandymas.jpg', nuotraukos_aprasymas: 'Bandomasis paveikslėlis',
    priedai: [{ pavadinimas: 'Bandomasis priedas', failas: '/dokumentai/protokolas.pdf' }, { pavadinimas: 'Dingęs priedas', failas: '/dokumentai/nera.pdf' }],
  }, `${pastraipa}\n\n## Antraštė\n\n${pastraipa} [Nuoroda](/kontaktai/).\n\n- pirmas\n- antras\n\n1. vienas\n2. du\n\n> Citata\n\n![Nuotrauka tekste](./nuotraukos/bandymas.jpg)\n\n![Dingusi](./nuotraukos/nera.jpg)\n\n### Mažesnė antraštė\n\nIlgas adresas https://www.pavyzdys.lt/labai/ilgas/kelias/be/tarpu/${'a'.repeat(70)}`);
  rasyti('content/naujienos/2026-07-24-facebook.md', { pavadinimas: 'Bandomasis įrašas iš „Facebook“', data: '2026-07-24', saltinis: 'facebook', fb_nuoroda: 'https://www.facebook.com/SodininkuBendrijaSernai' }, pastraipa);
  rasyti('content/naujienos/2026-07-23-be-pavadinimo.md', { data: '2026-07-23' }, pastraipa);
  rasyti('content/renginiai/2026-08-01-bandomasis.md', { pavadinimas: 'Bandomoji talka', data: '2026-08-01', laikas: '11:00', vieta: 'Prie bendrijos būstinės' }, pastraipa);
  rasyti('content/renginiai/2026-08-09-bandomasis.md', { pavadinimas: 'Bandomasis renginys be laiko', data: '2026-08-09' }, '');

  const dok = (id, pavadinimas, kategorija, data, failas, aprasymas) => rasyti(`content/dokumentai/${id}.yml`, { pavadinimas, kategorija, data, failas: `/dokumentai/${failas}`, aprasymas });
  dok('a', 'Bandomasis narių susirinkimo protokolas', 'Susirinkimų protokolai', '2026-03-15', 'protokolas.pdf', 'Bandomasis aprašymas.');
  dok('b', 'Bandomasis ankstesnis protokolas labai ilgu pavadinimu, kuris telefone netelpa į vieną eilutę', 'Susirinkimų protokolai', '2025-03-15', 'protokolas.pdf');
  dok('c', 'Bandomieji įstatai', 'Įstatai ir taisyklės', '2020-01-10', 'istatai.pdf');
  dok('d', 'Bandomasis prašymas', 'Tokios kategorijos nėra', '2024-01-10', 'prasymas.pdf');
  dok('e', 'Dokumentas be failo', 'Kita', '2024-01-10', 'nera.pdf');
  const n = (failas, aprasymas) => ({ nuotrauka: `./nuotraukos/${failas}`, ...(aprasymas ? { aprasymas } : {}) });
  rasyti('content/albumai/2026-07-20-bandomasis.yml', {
    pavadinimas: 'Bandomasis albumas', data: '2026-07-20', aprasymas: 'Bandomasis albumo aprašymas.',
    nuotraukos: [n('gulscia.jpg', 'Gulsčia nuotrauka'), n('stacia.jpg'), n('maza.jpg', 'Maža nuotrauka su ilgesniu aprašymu, kuris netelpa į vieną eilutę'), n('kvadratas.jpg'), n('plati.jpg'), n('nera.jpg')],
  });
  rasyti('content/albumai/2026-07-01-tuscias.yml', { pavadinimas: 'Tuščias albumas', data: '2026-07-01', nuotraukos: [] });
  rasyti('content/puslapiai/bandomasis.md', { pavadinimas: 'Bandomasis puslapis', rodyti_porasteje: true }, pastraipa);
  rasyti('content/puslapiai/kontaktai.md', { pavadinimas: 'Užimtas adresas' }, pastraipa);
  return { SB_TURINYS: saknis, SB_VIESAS: viesas };
}
