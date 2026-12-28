import type { APIRoute } from 'astro';
import rss from '@astrojs/rss';
import { svetaine } from '../lib/duomenys.ts';
import { naujienos, naujienosAdresas, naujienosSantrauka } from '../lib/irasai.ts';

export const GET: APIRoute = async (context) => rss({
  title: 'Sodininkų bendrija „Šernai“ – naujienos',
  description: svetaine().aprasas,
  site: context.site as URL,
  customData: '<language>lt</language>',
  items: (await naujienos()).slice(0, 20).map((n) => ({
    title: n.data.pavadinimas,
    pubDate: new Date(`${n.data.data}T09:00:00Z`),
    description: naujienosSantrauka(n),
    link: naujienosAdresas(n),
  })),
});
