/* Žmonių nuotraukos Kontaktuose. Kuriamos čia, o ne „Astro“ getImage(), dėl trijų dalykų: kontaktai.yml nėra turinio
   kolekcija, todėl image() jai netinka; veidui išlaikyti reikia savo apkarpymo (sharp „position“ moka tik kraštus ir
   vidurį); sugadintas failas neturi sustabdyti kūrimo. Įkeltas failas į dist/ nepatenka niekada – publikuojamos tik
   čia sukurtos kopijos (src/pages/portretai/). Metaduomenų, taip pat ir fotografavimo vietos, jose nelieka. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ispeti } from './aplinka.ts';
import { kontaktai } from './duomenys.ts';
import { PORTRETO, koduojami } from './nuotraukos.ts';

const SANTYKIS = 4 / 5;
/** Kurią atmetamo aukščio dalį nukirpti viršuje: veidas dažniausiai būna viršutinėje kadro dalyje. */
const VIRSUJE = 0.3;
const KOKYBE = 80;

export interface Dydis { vardas: string; plotis: number; duomenys: Buffer<ArrayBuffer> }

/** Didžiausias stačias 4:5 plotas: horizontaliai – per vidurį, vertikaliai – arčiau viršaus. */
export function iskarpa(width: number, height: number): { left: number; top: number; width: number; height: number } {
  const w = Math.max(1, Math.min(width, Math.round(height * SANTYKIS)));
  const h = Math.max(1, Math.min(height, Math.round(width / SANTYKIS)));
  return { left: Math.floor((width - w) / 2), top: Math.round((height - h) * VIRSUJE), width: w, height: h };
}

async function sumazinti(duomenys: Buffer, atspaudas: string): Promise<Dydis[]> {
  // autoOrient – pagal telefono įrašytą pasukimą (EXIF); matmenys skaičiuojami jau pasukus
  const { autoOrient, format } = await sharp(duomenys).metadata();
  const plotas = iskarpa(autoOrient.width, autoOrient.height);
  return Promise.all(koduojami({ width: plotas.width, format: format === 'svg' ? 'png' : format }, PORTRETO).map(async (plotis) => ({
    vardas: `${atspaudas}-${plotis}`,
    plotis,
    duomenys: Buffer.from(await sharp(duomenys).autoOrient().extract(plotas)
      .resize(plotis, Math.round(plotis / SANTYKIS), { fit: 'fill' }).webp({ quality: KOKYBE }).toBuffer()),
  })));
}

const sukurti = new Map<string, Promise<Dydis[]>>();

/** Nuotraukos kopijos nuo mažiausios; be nuotraukos ar neperskaičius failo – tuščia. Ta pati nuotrauka, pasirinkta
    keliems žmonėms, sukuriama vieną kartą: vardas – turinio atspaudas, todėl jame nėra ir žmogaus vardo. */
export async function portretas(failas: string): Promise<Dydis[]> {
  if (!failas) return [];
  try {
    const duomenys = readFileSync(failas);
    const atspaudas = createHash('sha256').update(duomenys).digest('hex').slice(0, 12);
    if (!sukurti.has(atspaudas)) sukurti.set(atspaudas, sumazinti(duomenys, atspaudas));
    return await (sukurti.get(atspaudas) as Promise<Dydis[]>);
  } catch (e) {
    ispeti(`kontaktai: nuotraukos „${path.basename(failas)}“ nepavyko perskaityti – žmogus rodomas be nuotraukos (${(e as Error).message.split('\n')[0]})`);
    return [];
  }
}

/** Visi publikuojami portretų failai. */
export async function visiPortretai(): Promise<Dydis[]> {
  const { asmenys, valdyba } = kontaktai();
  const visi = (await Promise.all([...asmenys, ...valdyba].map((z) => portretas(z.nuotrauka)))).flat();
  return [...new Map(visi.map((d) => [d.vardas, d])).values()];
}
