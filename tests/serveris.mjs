/* Sukuria svetainę su bandomuoju turiniu (2026-07-27, laistymo sezonas) ir ją paleidžia. Tvarkaraščiai ne sezono
   metu – adresu /ne-sezonas/tvarkarasciai/. Kontaktai: /kontaktai/ – be nuotraukų, /dalis/kontaktai/ – jas turi dalis
   žmonių, /visi/kontaktai/ – visi */
import { spawn } from 'node:child_process';
import { cpSync } from 'node:fs';
import { kurti } from './kurti.mjs';

const { aplinka } = await kurti('pilnas', 'ekranai', { SIANDIEN: '2026-07-27', SEZONAS: 'taip' });
await kurti('pilnas', 'ne-sezonas', { SIANDIEN: '2026-07-27', SEZONAS: 'ne' }, 'dalis');
await kurti('pilnas', 'visi', { SIANDIEN: '2026-07-27', SEZONAS: 'taip' }, 'visi');
for (const [is, i] of [['ne-sezonas/tvarkarasciai', 'ne-sezonas/tvarkarasciai'], ['ne-sezonas/kontaktai', 'dalis/kontaktai'], ['visi/kontaktai', 'visi/kontaktai'], ['ne-sezonas/portretai', 'portretai'], ['visi/portretai', 'portretai']]) {
  cpSync(`.bandymai/${is}`, `.bandymai/ekranai/${i}`, { recursive: true });
}
spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', '--port', process.argv[2] ?? '4399'], { env: aplinka, stdio: 'inherit' });
