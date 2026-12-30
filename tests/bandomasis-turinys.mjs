/* Sudaro bandomąjį svetainės turinį kataloge .bandymai/ (į repozitoriją jis nepatenka):
   daug naujienų, svarbus pranešimas, priedai, dokumentai, albumas su nuotraukomis, nepilni ir
   klaidingi įrašai. Pagrindas – tests/pavyzdziai/turinys, o ne tikras svetainės turinys: testai
   vykdomi prieš publikuojant ir neturi priklausyti nuo to, ką įvedė administratorius. */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import YAML from 'yaml';

const PAVYZDYS = 'tests/pavyzdziai/turinys';
const PDF = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%${'x'.repeat(180_000)}\n%%EOF\n`;

/** @param {'pilnas' | 'tuscias'} rusis
    @param {string} vardas – katalogo vardas, kad vienu metu vykdomi testai vienas kitam netrukdytų
    @param {'visi' | 'dalis' | undefined} portretai – kas Kontaktuose turi nuotrauką; nenurodžius – niekas */
export async function paruostiTurini(rusis, vardas = rusis, portretai = undefined) {
  const saknis = path.resolve('.bandymai', `turinys-${vardas}`);
  const viesas = path.resolve('.bandymai', `viesas-${vardas}`);
  for (const k of [saknis, viesas]) rmSync(k, { recursive: true, force: true });
  const ikelti = path.join('public', 'dokumentai');
  cpSync('public', viesas, { recursive: true, filter: (f) => !path.normalize(f).startsWith(ikelti) });
  cpSync(`${PAVYZDYS}/data`, path.join(saknis, 'data'), { recursive: true });
  // Atliekų rūšys per /admin nekeičiamos – tikrinamos tikrosios
  cpSync('src/data/atlieku-rusys.yml', path.join(saknis, 'data/atlieku-rusys.yml'));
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

  cpSync(`${PAVYZDYS}/content`, path.join(saknis, 'content'), { recursive: true });
  rasyti('data/atlieku-patikra.yml', { patikrinta: '2027-01-04' });
  const foto = async (f, w, h, spalva, pasukimas = 1) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${spalva}"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 3}" fill="#f2b807"/><path d="M0 ${h}L${w / 3} ${h / 2}L${w / 1.5} ${h}Z" fill="#1b4d3a"/></svg>`;
    await sharp(Buffer.from(svg)).withMetadata({ orientation: pasukimas }).jpeg({ quality: 80 }).toFile(path.join(saknis, 'content', f));
  };
  await Promise.all([
    foto('naujienos/nuotraukos/bandymas.jpg', 1600, 1067, '#8ab6cc'),
    foto('albumai/nuotraukos/gulscia.jpg', 2000, 1333, '#8ab6cc'),
    foto('albumai/nuotraukos/stacia.jpg', 1333, 2000, '#c9d8b6'),
    foto('albumai/nuotraukos/maza.jpg', 500, 375, '#d9c3a3'),
    foto('albumai/nuotraukos/kvadratas.jpg', 1200, 1200, '#b7c7d9'),
    foto('albumai/nuotraukos/plati.jpg', 2000, 900, '#dcd3e6'),
  ]);
  if (portretai) await paruostiPortretus();
  writeFileSync(path.join(saknis, 'content/albumai/nuotraukos/piesinys.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#c9d8b6"/><circle cx="400" cy="300" r="160" fill="#f2b807"/></svg>');
  mkdirSync(path.join(viesas, 'dokumentai/senas'), { recursive: true });
  for (const f of [
    'protokolas.pdf', 'istatai.pdf', 'prasymas.pdf', 'Priedas Nr. 2 (Šernai & Ko).PDF', 'is-teksto.pdf',
    // Į šiuos niekas nenurodo arba nurodo tik nepublikuojamas įrašas
    'istrintos-naujienos.pdf', 'Istatai.PDF.pdf', 'nepublikuojamo.pdf', 'senas/likęs 100%.pdf',
  ]) writeFileSync(path.join(viesas, 'dokumentai', f), PDF);

  const pastraipa = 'Čia bandomasis tekstas, skirtas patikrinti, kaip puslapyje atrodo įprasto ilgio pastraipa su lietuviškomis raidėmis ą, č, ę, ė, į, š, ų, ū, ž.';
  for (let i = 1; i <= 22; i++) {
    rasyti(`content/naujienos/2026-05-${String(i).padStart(2, '0')}-bandymas-${i}.md`, { pavadinimas: `Bandomoji naujiena nr. ${i}`, data: `2026-05-${String(i).padStart(2, '0')}`, svarbu: false, saltinis: 'svetaine' }, pastraipa);
  }
  rasyti('content/naujienos/2026-07-25-visi-laukai.md', {
    pavadinimas: 'Bandomasis svarbus pranešimas: kelio remontas prie bendrijos įvažiavimo', data: '2026-07-25', svarbu: true, svarbu_iki: '2099-01-01',
    nuotrauka: './nuotraukos/bandymas.jpg', nuotraukos_aprasymas: 'Bandomasis paveikslėlis',
    priedai: [{ pavadinimas: 'Bandomasis priedas', failas: '/dokumentai/protokolas.pdf' }, { pavadinimas: 'Dingęs priedas', failas: '/dokumentai/nera.pdf' },
      { pavadinimas: 'Priedas didžiosiomis raidėmis', failas: '/dokumentai/Priedas Nr. 2 (Šernai & Ko).PDF' }],
  }, `${pastraipa}\n\n## Antraštė\n\n${pastraipa} [Nuoroda](/kontaktai/) ir [dokumentas](https://sbsernai.lt/dokumentai/is-teksto.pdf#page=2).\n\n- pirmas\n- antras\n\n1. vienas\n2. du\n\n> Citata\n\n![Nuotrauka tekste](./nuotraukos/bandymas.jpg)\n\n![Dingusi](./nuotraukos/nera.jpg)\n\n### Mažesnė antraštė\n\nIlgas adresas https://www.pavyzdys.lt/labai/ilgas/kelias/be/tarpu/${'a'.repeat(70)}`);
  // Naujausias, bet greitai nustojantis galioti: po jo rodomas ankstesnis
  rasyti('content/naujienos/2026-07-26-trumpai-galioja.md', { pavadinimas: 'Bandomasis trumpai galiojantis pranešimas', data: '2026-07-26', svarbu: true, svarbu_iki: '2026-07-29' }, pastraipa);
  rasyti('content/naujienos/2026-07-24-facebook.md', { pavadinimas: 'Bandomasis įrašas iš „Facebook“', data: '2026-07-24', saltinis: 'facebook', fb_nuoroda: 'https://www.facebook.com/SodininkuBendrijaSernai' }, pastraipa);
  rasyti('content/naujienos/2026-07-23-be-pavadinimo.md', { data: '2026-07-23', priedai: [{ pavadinimas: 'Priedas', failas: '/dokumentai/nepublikuojamo.pdf' }] }, pastraipa);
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
  rasyti('content/albumai/2026-06-01-piesiniai.yml', { pavadinimas: 'Bandomieji piešiniai', data: '2026-06-01', nuotraukos: [n('piesinys.svg', 'Piešinys')] });
  rasyti('content/albumai/2026-07-01-tuscias.yml', { pavadinimas: 'Tuščias albumas', data: '2026-07-01', nuotraukos: [] });
  rasyti('content/puslapiai/bandomasis.md', { pavadinimas: 'Bandomasis puslapis', rodyti_porasteje: true }, pastraipa);
  rasyti('content/puslapiai/kontaktai.md', { pavadinimas: 'Užimtas adresas' }, pastraipa);
  return { SB_TURINYS: saknis, SB_VIESAS: viesas };

  /** Žmonių „nuotraukos“ – tie patys piešiniai: skirtingų proporcijų, maža, pasukta (EXIF), sugadinta. */
  async function paruostiPortretus() {
    const p = '../data/kontaktu-nuotraukos';
    mkdirSync(path.join(saknis, 'data/kontaktu-nuotraukos'), { recursive: true });
    await Promise.all([
      foto(`${p}/gulscia.jpg`, 1200, 800, '#8ab6cc'), foto(`${p}/stacia.jpg`, 800, 1200, '#c9d8b6'), foto(`${p}/kvadratas.jpg`, 900, 900, '#b7c7d9'),
      foto(`${p}/maza.jpg`, 90, 60, '#d9c3a3'), foto(`${p}/pasukta.jpg`, 1200, 800, '#dcd3e6', 6),
    ]);
    writeFileSync(path.join(saknis, 'data/kontaktu-nuotraukos/sugadinta.webp'), 'tai ne nuotrauka');
    writeFileSync(path.join(saknis, 'data/kontaktu-nuotraukos/niekieno.jpg'), 'į šį failą niekas nenurodo');
    const k = YAML.parse(readFileSync(`${PAVYZDYS}/data/kontaktai.yml`, 'utf8'));
    const n = (f) => ({ nuotrauka: `./kontaktu-nuotraukos/${f}` });
    const [pirmininkas, buhaltere, santechnikas] = k.asmenys;
    rasyti('data/kontaktai.yml', portretai === 'visi' ? {
      ...k,
      asmenys: [{ ...pirmininkas, ...n('gulscia.jpg') }, { ...buhaltere, vardas: 'Ona Marija Vasiliauskienė', ...n('stacia.jpg') }, { ...santechnikas, vardas: 'Šarūnas Žukas', ...n('kvadratas.jpg') }],
      valdyba: [
        { vardas: 'Vardenis Pavardenis', pareigos: 'pirmininkas', ...n('gulscia.jpg') }, { vardas: 'Vardenė Pavardenienė', ...n('pasukta.jpg') },
        { vardas: 'Ilgavardė Ilgapavardaitytė', pareigos: 'pirmininko pavaduotoja', ...n('maza.jpg') }, { vardas: 'Ona Bandomoji', ...n('kvadratas.jpg') }, { vardas: 'Jonas Bandomasis', ...n('stacia.jpg') },
      ],
    } : {
      // Kai kam nuotraukos nėra, jos failas dingęs arba sugadintas; valdyboje – ir seno pavidalo įrašas
      ...k,
      asmenys: [{ ...pirmininkas, ...n('stacia.jpg') }, { ...buhaltere, vardas: 'Ona Marija Vasiliauskienė', ...n('dingusi.jpg') }, santechnikas],
      valdyba: [
        { vardas: 'Vardenis Pavardenis', pareigos: 'pirmininkas', ...n('stacia.jpg') }, 'Vardenė Pavardenienė (pavaduotoja)', { pareigos: 'narys be vardo' },
        { vardas: 'Šarūnas Žukas', ...n('sugadinta.webp') }, { vardas: 'Ilgavardė Ilgapavardaitytė', pareigos: 'narė', nuotrauka: '' }, { vardas: 'Ona Bandomoji', ...n('maza.jpg') },
      ],
    });
  }
}
