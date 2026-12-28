/* Sukuria svetainę su bandomuoju turiniu (2026-07-27, laistymo sezonas) ir ją paleidžia */
import { spawn } from 'node:child_process';
import { kurti } from './kurti.mjs';

const { aplinka } = await kurti('pilnas', 'ekranai', { SIANDIEN: '2026-07-27', SEZONAS: 'taip' });
spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', '--port', process.argv[2] ?? '4399'], { env: aplinka, stdio: 'inherit' });
