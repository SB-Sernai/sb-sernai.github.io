# Sodininkų bendrijos „Šernai“ svetainė

Svetainė sukurta su [Astro](https://astro.build) ir publikuojama per „GitHub Pages“: <https://sbsernai.lt/>.

Turinys – naujienos, renginiai, dokumentai, albumai, grafikai, kontaktai – keičiamas administravimo lange `/admin/`. Išsaugoti pakeitimai svetainėje atsiranda per kelias minutes. Svetainė perkuriama kasnakt, o atliekų išvežimo grafikas VšĮ „Gargždų švara“ puslapyje pasitikrinamas kartą per savaitę, pirmadienio naktį; norint patikrinti iškart, nustatymuose „Atliekų grafiko nustatymai“ yra laukas „Patikrinti grafiką dabar“.

## Darbas su kodu

Reikia „Node.js“ 24 arba naujesnės versijos.

| Komanda | Ką daro |
|---|---|
| `npm install` | įdiegia priklausomybes |
| `npm run dev` | paleidžia svetainę vietoje (<http://localhost:4321>) |
| `npm run build` | sukuria svetainę kataloge `dist/` |
| `npm test` | datų, atliekų grafiko, dokumentų ir kūrimo testai; vykdomi ir prieš publikuojant |
| `npm run test:ekranai` | išvaizdos ir sąveikos testai visuose ekranų pločiuose |

Techninės taisyklės ir susitarimai – [CLAUDE.md](CLAUDE.md).
