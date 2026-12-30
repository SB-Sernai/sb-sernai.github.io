/* Kontaktų duomenys ir žmonių nuotraukos: valdyba senu ir nauju pavidalu, dingę failai, inicialai, apkarpymas */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import sharp from 'sharp';
import YAML from 'yaml';
import { PORTRETO } from '../src/lib/nuotraukos.ts';
import { inicialai } from '../src/lib/tekstas.ts';

const TURINYS = mkdtempSync(path.join(tmpdir(), 'sb-kontaktai-'));
const NUOTRAUKOS = path.join(TURINYS, 'data/kontaktu-nuotraukos');
mkdirSync(NUOTRAUKOS, { recursive: true });
after(() => rmSync(TURINYS, { recursive: true, force: true }));
// Turinio katalogas nustatomas įkeliant modulį
process.env.SB_TURINYS = TURINYS;
const { kontaktai } = await import('../src/lib/duomenys.ts');
const { iskarpa, portretas, visiPortretai } = await import('../src/lib/portretai.ts');

const irasyti = (duomenys: object): void => writeFileSync(path.join(TURINYS, 'data/kontaktai.yml'), YAML.stringify(duomenys));
const valdyba = (v: unknown): ReturnType<typeof kontaktai>['valdyba'] => { irasyti({ valdyba: v }); return kontaktai().valdyba; };
const narys = (vardas: string, pareigos = '', nuotrauka = ''): object => ({ vardas, pareigos, nuotrauka });
const sukurti = (f: string, w: number, h: number, orientation = 1): Promise<unknown> =>
  // Viršus raudonas, apačia mėlyna – matyti, kas nukirpta ir ar teisingai pasukta
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#00f"/><rect width="100%" height="50%" fill="#f00"/></svg>`))
    .withMetadata({ orientation }).jpeg().toFile(path.join(NUOTRAUKOS, f));

test('valdyba: senas, naujas ir mišrus pavidalas', () => {
  assert.deepEqual(valdyba(['Vardenis Pavardenis (pirmininkas)', ' Vardenė Pavardenienė ']), [narys('Vardenis Pavardenis (pirmininkas)'), narys('Vardenė Pavardenienė')]);
  assert.deepEqual(valdyba([{ vardas: 'Vardenis Pavardenis', pareigos: 'pirmininkas' }, { vardas: 'Vardenė Pavardenienė' }]), [narys('Vardenis Pavardenis', 'pirmininkas'), narys('Vardenė Pavardenienė')]);
  assert.deepEqual(valdyba([{ vardas: 'Vardenis Pavardenis', pareigos: null }, 'Vardenė Pavardenienė']), [narys('Vardenis Pavardenis'), narys('Vardenė Pavardenienė')]);
});

test('valdyba: narys be vardo praleidžiamas, netinkami duomenys kūrimo nesustabdo', () => {
  assert.deepEqual(valdyba([{ pareigos: 'pirmininkas' }, { vardas: '  ' }, '', null, ['a'], {}, { vardas: { a: 1 } }, { vardas: 'Ona' }]), [narys('Ona')]);
  for (const v of [null, undefined, 'tekstas', 5, { a: 1 }, []]) assert.deepEqual(valdyba(v), []);
});

test('nuotrauka: tuščia, ne tekstas ar dingęs failas – žmogus be nuotraukos ir įspėjimas', async (t) => {
  const ispejimai = t.mock.method(console, 'warn', () => undefined).mock;
  for (const nuotrauka of ['', '  ', null, 5, ['a.jpg'], { src: 'a.jpg' }]) {
    irasyti({ asmenys: [{ vardas: 'Ona', nuotrauka }], valdyba: [{ vardas: 'Ona', nuotrauka }] });
    const k = kontaktai();
    assert.equal(k.asmenys[0]?.nuotrauka, '');
    assert.equal(k.valdyba[0]?.nuotrauka, '');
  }
  assert.equal(ispejimai.callCount(), 0, 'neįvesta – ne klaida');
  // „.“ ir „/“ – katalogai, ne failai
  for (const nuotrauka of ['./kontaktu-nuotraukos/nera.jpg', '../../../slaptas.txt', '.', './kontaktu-nuotraukos/..']) {
    irasyti({ asmenys: [{ vardas: 'Ona', nuotrauka }] });
    const pries = ispejimai.callCount();
    assert.equal(kontaktai().asmenys[0]?.nuotrauka, '', nuotrauka);
    assert.equal(ispejimai.callCount(), pries + 1, nuotrauka);
  }
  assert.match(String(ispejimai.calls[0]?.arguments[0]), /nerastas nuotraukos failas „\.\/kontaktu-nuotraukos\/nera\.jpg“/);

  writeFileSync(path.join(NUOTRAUKOS, 'sugadinta.webp'), 'tai ne nuotrauka');
  irasyti({ asmenys: [{ vardas: 'Ona', nuotrauka: './kontaktu-nuotraukos/sugadinta.webp' }] });
  assert.deepEqual(await visiPortretai(), []);
  assert.match(String(ispejimai.calls.at(-1)?.arguments[0]), /„sugadinta\.webp“ nepavyko perskaityti/);
});

test('nuotrauka randama, kad ir kaip įrašytas jos kelias', async () => {
  await sukurti('foto.jpg', 1000, 800);
  for (const nuotrauka of ['./kontaktu-nuotraukos/foto.jpg', 'kontaktu-nuotraukos/foto.jpg', '/src/data/kontaktu-nuotraukos/foto.jpg', 'foto.jpg']) {
    irasyti({ asmenys: [{ vardas: 'Ona', nuotrauka }] });
    assert.equal(kontaktai().asmenys[0]?.nuotrauka, path.join(NUOTRAUKOS, 'foto.jpg'), nuotrauka);
  }
});

test('ta pati nuotrauka dviem žmonėms publikuojama vieną kartą, vardo joje nėra', async () => {
  const n = './kontaktu-nuotraukos/foto.jpg';
  irasyti({ asmenys: [{ vardas: 'Ona', nuotrauka: n }], valdyba: [{ vardas: 'Ona', nuotrauka: n }, { vardas: 'Jonas' }] });
  const visi = await visiPortretai();
  assert.deepEqual(visi.map((d) => d.plotis), PORTRETO);
  for (const d of visi) assert.match(d.vardas, /^[\da-f]{12}-\d+$/);
});

test('iškarpa – 4:5, per vidurį ir arčiau viršaus', () => {
  assert.deepEqual(iskarpa(1600, 1000), { left: 400, top: 0, width: 800, height: 1000 });
  assert.deepEqual(iskarpa(800, 1600), { left: 0, top: 180, width: 800, height: 1000 });
  assert.deepEqual(iskarpa(1000, 1000), { left: 100, top: 0, width: 800, height: 1000 });
  assert.deepEqual(iskarpa(800, 1000), { left: 0, top: 0, width: 800, height: 1000 });
  for (const [w, h] of [[1, 1], [3, 1000], [1000, 3], [799, 1001]] as const) {
    const i = iskarpa(w, h);
    assert.ok(i.width >= 1 && i.height >= 1 && i.left >= 0 && i.top >= 0 && i.left + i.width <= w && i.top + i.height <= h, `${w}×${h}`);
  }
});

test('kopijos: ne daugiau kaip du dydžiai, maža nedidinama, pasukimas teisingas, be metaduomenų', async () => {
  assert.deepEqual(PORTRETO, [192, 288]);
  const matmenys = async (f: string): Promise<string[]> => Promise.all((await portretas(path.join(NUOTRAUKOS, f))).map(async ({ duomenys }) => {
    const m = await sharp(duomenys).metadata();
    assert.equal(m.format, 'webp');
    assert.equal(m.exif, undefined);
    assert.equal(m.orientation, undefined);
    return `${m.width}×${m.height}`;
  }));
  await Promise.all([sukurti('stacia.jpg', 800, 1200), sukurti('kvadratas.jpg', 800, 800), sukurti('maza.jpg', 90, 60), sukurti('vidutine.jpg', 250, 400), sukurti('pasukta.jpg', 1200, 800, 6)]);
  for (const f of ['foto.jpg', 'stacia.jpg', 'kvadratas.jpg', 'pasukta.jpg']) assert.deepEqual(await matmenys(f), ['192×240', '288×360'], f);
  assert.deepEqual(await matmenys('maza.jpg'), ['48×60']);
  assert.deepEqual(await matmenys('vidutine.jpg'), ['192×240', '250×313']);

  // 6 – „viršus yra dešinėje“: gulsčiame faile raudona pusė (viršus) pasukus atsiduria dešinėje
  const { data, info } = await sharp((await portretas(path.join(NUOTRAUKOS, 'pasukta.jpg'))).at(-1)!.duomenys).raw().toBuffer({ resolveWithObject: true });
  const spalva = (x: number, y: number): 'raudona' | 'mėlyna' => (data[(y * info.width + x) * info.channels]! > 128 ? 'raudona' : 'mėlyna');
  assert.deepEqual([spalva(20, 20), spalva(20, 340), spalva(268, 20), spalva(268, 340)], ['mėlyna', 'mėlyna', 'raudona', 'raudona']);
});

test('inicialai', () => {
  for (const [vardas, pareigos, rezultatas] of [
    ['Julius Jonikis', '', 'JJ'], ['Ona Marija Sadauskienė', 'Buhalterė', 'OS'], ['Šarūnas Žukas', '', 'ŠŽ'], ['', 'Santechnikas', 'S'],
    ['', 'Valdybos pirmininkas', 'V'], ['Ona', '', 'O'], ['ąžuolas ėglė', '', 'ĄĖ'], ['Vardenis Pavardenis (pirmininkas)', '', 'VP'],
    ['  Rasa   Petraitė-Jonaitė ', '', 'RP'], ['„Ona“ 2 Petraitė', '', 'OP'], ['', '', ''],
  ] as const) assert.equal(inicialai(vardas, pareigos), rezultatas, vardas || pareigos);
});
