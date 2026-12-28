import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { tarpai } from './src/lib/tekstas.ts';

/* Bandomajam kūrimui (tests/) turinys, viešas katalogas ir rezultatas imami iš kitur */
const bandymas = process.env.SB_BANDYMAS;

/** Tekste nurodyta, bet ištrinta nuotrauka neturi sustabdyti svetainės kūrimo. */
const praleistiDingusiasNuotraukas = {
  name: 'praleisti-dingusias-nuotraukas',
  image(node, ctx) {
    if (!ctx.fileURL || /^(?:[a-z]+:|\/)/i.test(node.url)) return;
    if (existsSync(fileURLToPath(new URL(node.url, ctx.fileURL)))) return;
    console.warn(`[turinys] ${fileURLToPath(ctx.fileURL)}: nerastas nuotraukos failas „${node.url}“ – nuotrauka nerodoma`);
    ctx.replaceNode(node, { type: 'text', value: '' });
  },
};

/** „14 d.“ ir brūkšniai tekste neišskiriami per dvi eilutes. */
const neskaidomiTarpai = {
  name: 'neskaidomi-tarpai',
  text(node, ctx) {
    const value = tarpai(node.value);
    if (value !== node.value) ctx.replaceNode(node, { type: 'text', value });
  },
};

export default defineConfig({
  site: 'https://sbsernai.lt',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  publicDir: process.env.SB_VIESAS ?? './public',
  ...(bandymas ? { outDir: `./.bandymai/${bandymas}`, cacheDir: `./.bandymai/podelis-${bandymas}` } : {}),
  integrations: [sitemap()],
  image: { layout: 'constrained' },
  markdown: {
    processor: satteri({
      mdastPlugins: [praleistiDingusiasNuotraukas, neskaidomiTarpai],
      // Angliškos kabutės lietuviškame tekste netinka – tekstas paliekamas toks, koks parašytas
      features: { smartPunctuation: false },
    }),
    syntaxHighlight: false,
  },
  devToolbar: { enabled: false },
  vite: {
    build: {
      // Bendrijoje yra ir senesnių telefonų
      target: ['chrome100', 'edge100', 'firefox100', 'safari15', 'ios15'],
      cssTarget: ['chrome100', 'edge100', 'firefox100', 'safari15', 'ios15'],
    },
  },
});
