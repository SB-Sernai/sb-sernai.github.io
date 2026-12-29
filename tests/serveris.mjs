/* Sukuria svetainę su bandomuoju turiniu (2026-07-27, laistymo sezonas) ir ją paleidžia. Tvarkaraščiai ne sezono
   metu – adresu /ne-sezonas/tvarkarasciai/ */
import { spawn } from 'node:child_process';
import { cpSync } from 'node:fs';
import { kurti } from './kurti.mjs';

const { aplinka } = await kurti('pilnas', 'ekranai', { SIANDIEN: '2026-07-27', SEZONAS: 'taip' });
await kurti('pilnas', 'ne-sezonas', { SIANDIEN: '2026-07-27', SEZONAS: 'ne' });
cpSync('.bandymai/ne-sezonas/tvarkarasciai', '.bandymai/ekranai/ne-sezonas/tvarkarasciai', { recursive: true });
spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', '--port', process.argv[2] ?? '4399'], { env: aplinka, stdio: 'inherit' });
