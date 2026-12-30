/* Bandomasis kūrimas. „Astro“ visiems to paties katalogo kūrimams naudoja bendrą .astro/,
   todėl vienu metu vykdomi testai kuria paeiliui – laukia užrakto. */
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { promisify } from 'node:util';
import { paruostiTurini } from './bandomasis-turinys.mjs';

const UZRAKTAS = '.bandymai/uzraktas';
const miegoti = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param {'pilnas' | 'tuscias'} rusis
    @param {string} vardas
    @param {Record<string, string>} aplinka
    @param {'visi' | 'dalis'} [portretai]
    @returns {Promise<{ isvestis: string, aplinka: Record<string, string | undefined> }>} */
export async function kurti(rusis, vardas, aplinka, portretai) {
  mkdirSync('.bandymai', { recursive: true });
  for (;;) {
    try { mkdirSync(UZRAKTAS); break; } catch {
      // Nutraukto testo paliktas užraktas nebegalioja po minutės
      try { if (Date.now() - statSync(UZRAKTAS).mtimeMs > 60_000) rmSync(UZRAKTAS, { recursive: true, force: true }); } catch { /* ką tik atrakinta */ }
      await miegoti(200);
    }
  }
  try {
    rmSync(`.bandymai/podelis-${vardas}/data-store.json`, { force: true });
    const env = { ...process.env, ...(await paruostiTurini(rusis, vardas, portretai)), SB_BANDYMAS: vardas, NO_COLOR: '1', ...aplinka };
    const { stdout, stderr } = await promisify(execFile)(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], { env, maxBuffer: 1e8 });
    return { isvestis: stdout + stderr, aplinka: env };
  } finally {
    rmSync(UZRAKTAS, { recursive: true, force: true });
  }
}
