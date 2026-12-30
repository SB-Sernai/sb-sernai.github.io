/* Kokių dydžių failai kuriami iš įkeltos nuotraukos. Kiekvienas dydis – papildomas kodavimas per šaltą
   kūrimą ir vieta svetainėje, todėl jų tik tiek, kiek ekranui reikia; didžiausias visada yra pats
   įkeltas failas, neperkoduotas.

   getImage() visada kviečiama su layout: 'none': kitaip pagal bendrą astro.config.mjs nuostatą ji dar
   sukuria visą dydžių rinkinį, kurio niekas nenaudoja. */

export interface Vaizdas { width: number; format: string }

/** Tinklelio miniatiūra ekrane užima 170–320 px: pirmasis dydis – 1× ekranams ir 2× telefonams, antrasis –
    2× kompiuteriams ir 3× telefonams. */
export const MINIATIUROS = [360, 640];
/** Galerijos viršeliai ir nuotraukos pagrindiniame puslapyje telefone ar planšetėje didesni, bet jų – vos kelios. */
export const DIDESNES = [...MINIATIUROS, 960];
/** Naujienos ar renginio nuotrauka; tekste esančioms tie patys dydžiai nurodyti astro.config.mjs. */
export const STRAIPSNIO = [760, 1100];
/** Žmogaus nuotrauka Kontaktuose: didžiausias rėmelis – 96 × 120 px, telefone – 72 × 90 px. Pirmasis dydis – 2×
    ekranams, antrasis – 3×. */
export const PORTRETO = [192, 288];
/** Iki tiek /admin sumažina nuotrauką prieš įkeldamas (config.yml, raster_image). */
export const IKELIAMA = 1600;

const SVG = 'svg';

/** Koduojami pločiai: mažesni už nuotrauką, o jei ji pati mažesnė už didžiausią – ir jos plotis. Nedidinama. */
export function koduojami({ width, format }: Vaizdas, plociai: readonly number[]): number[] {
  if (format === SVG) return [];
  return [...new Set([...plociai.filter((w) => w < width), Math.min(width, Math.max(...plociai))])];
}

/** Papildomas peržiūros dydis. Įkeltas failas iki 1600 px telefonui tinka toks, koks yra; anksčiau įkelti
    2000 px failai perpus sunkesni, todėl telefonams kuriamas mažesnis. */
export const perziuros = (v: Vaizdas): number[] => (v.format !== SVG && v.width > IKELIAMA ? [1200] : []);

/** Straipsnio nuotrauka: didžiausias dydis – pats failas, jei jis įkeltas per /admin (WebP, ne per platus). */
export function straipsnio(v: Vaizdas): { plociai: number[]; originalas: boolean } {
  const didziausias = Math.max(...STRAIPSNIO);
  if (v.format === 'webp' && v.width > didziausias && v.width <= 2000) return { plociai: STRAIPSNIO, originalas: true };
  return { plociai: v.width > didziausias ? [...STRAIPSNIO, 1520] : STRAIPSNIO, originalas: false };
}
