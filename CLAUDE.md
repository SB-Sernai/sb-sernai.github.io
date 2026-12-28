# Svetainės repozitorijos taisyklės

Statinė „Astro“ svetainė sodininkų bendrijai „Šernai“. Kodo komentarai, įrašymo žinutės ir visi lankytojui ar administratoriui matomi tekstai – lietuviški. Repozitorija vieša: jokių slaptažodžių, raktų, vidinių užduočių ar ataskaitų.

## Komandos

| Komanda | Ką daro |
|---|---|
| `npm run dev` | kūrimo režimas; `/admin` atsidaro adresu `/admin/index.html` |
| `npm run build` | kūrimas į `dist/`; turi praeiti be įspėjimų |
| `npm run check` | tipų patikra |
| `npm test` | vienetų testai ir bandomieji kūrimai (be tinklo) |
| `npm run test:ekranai` | 13 ekranų pločių, „Chromium“ ir „WebKit“; pirmą kartą – `npx playwright install chromium webkit` |
| `npm run nuorodos` | vidinių nuorodų patikra kataloge `dist/` |
| `npm run grafikas` | atliekų grafiko importas iš gargzdusvara.eu (kreipiasi į tinklą – be reikalo nepaleisti) |

Prieš siunčiant: `npm run build`. Pakeitus kodą ar išvaizdą – dar `npm run check`, `npm test`, `npm run test:ekranai`. `npm run check` nepaleisti kartu su kūrimu: „Astro“ juose naudoja bendrą `.astro/`.

## Struktūra

```
src/content/      turinio kolekcijos (naujienos, renginiai, dokumentai, albumai, atlieku-grafikai, puslapiai)
src/data/         nustatymai: atliekos, atlieku-rusys, vanduo, kontaktai, svetaine
src/content.config.ts   kolekcijų schemos
src/lib/          logika be naršyklės ir be „Astro“ priklausomybių (išskyrus irasai.ts) – ją tikrina testai
src/scripts/      naršyklės skriptai (visa svetainė veikia ir be jų)
src/styles/       sernai.css – dizaino etalonas; papildymai.css – tai, ko etalone nėra; sriftai.css
public/admin/     „Sveltia CMS“
public/dokumentai/      įkelti PDF
scripts/          importas, nuorodų patikra
tests/            *.test.ts – vienetų testai, *.ekranai.ts – „Playwright“
```

## Turinio modelis

- Laukas keičiamas trijose vietose kartu: `src/content.config.ts` (arba `src/lib/duomenys.ts`), `public/admin/config.yml` ir jį rodantis puslapis.
- Schemos tyčia atlaidžios: valdybos nario klaida neturi sustabdyti kūrimo. Netinkama reikšmė laikoma neįvesta, įrašas be pavadinimo ar datos, dingęs PDF ar nuotrauka praleidžiami, o apie tai įspėjama (`ispeti()`; „Actions“ lange – geltonas pranešimas).
- Nuotraukos laikomos prie kolekcijos (`src/content/<kolekcija>/nuotraukos/`) ir sumažinamos kuriant. PDF – `public/dokumentai/`.
- Naujienos ir renginio failo vardas – `YYYY-MM-DD-pavadinimas`; jis yra ir puslapio adresas, todėl vėliau nekeičiamas.
- Laisvo puslapio (`puslapiai`) vardas negali sutapti su esamu skyriumi – toks praleidžiamas.
- Kabutės lietuviškos: „…“. Neskaidomus tarpus („14 d.“, brūkšniai) deda `tarpai()` iš `src/lib/tekstas.ts`; straipsnių tekstui – `astro.config.mjs` įskiepis.

## Datos

- „Šiandien“ – visada `Europe/Vilnius`. Datos – tekstai `YYYY-MM-DD`, skaičiuojama tik per `src/lib/datos.ts`.
- Viskas, kas priklauso nuo datos, sukuriama serveryje ir, jei nuo kūrimo data pasikeitė, patikslinama naršyklėje (`src/scripts/diena.ts`). Abu keliai naudoja tas pačias `src/lib/savaite.ts` funkcijas – logikos nedubliuoti.
- Kitą dieną pasižiūrėti galima taip: kūrimo režime `/?diena=2026-07-27&sezonas=taip`; kuriant – aplinkos kintamieji `SIANDIEN=2026-07-27 SEZONAS=taip`.

## Atliekų grafikas

- `scripts/atnaujinti-atlieku-grafika.mjs` paleidžiamas kasnakt, mygtuku „Publish Changes“ ir ranka paleidus darbą, bet ne siunčiant pakeitimus (`push`).
- Skriptas visada baigia sėkmingai. Turimų duomenų neperrašo, jei rūšies užklausa nepavyko, datų negauta arba einamiesiems ar būsimiems metams jų perpus mažiau. Praėję metai – archyvas.
- Tipas `plastikas_popietius` šaltinyje parašytas su klaida – taip ir siunčiama.
- Šaltinio neapkrauti: 4 užklausos per paleidimą, tik `vietove` iš nustatymų. Testai naudoja įrašytus atsakymus (`tests/pavyzdziai/`).
- Išjungus „Atnaujinti automatiškai“, grafikas pildomas ranka per `/admin`.

## Išvaizda

- `src/styles/sernai.css` – dizaino etalono kopija, jos nekeisti. Papildymai – `papildymai.css`, tais pačiais kintamaisiais.
- Trys pakopos: telefonas (iki 48rem), planšetė stačiai (iki 62rem), kompiuteris. Tikrinama nuo 320 px; ir ten antraščių žodžiai nelaužomi, o atliekų lentelė telpa be slinkimo.
- Liečiami valdikliai – ne mažesni kaip 44 px. Kas neveikia be JavaScript, žymima klase `js-only`.
- Viešuose puslapiuose – jokių išorinių užklausų. „Facebook“ įkeliamas tik paspaudus.
- Spausdinimui – atskiri A4 lapai (`Lapas.astro`), ekrane nematomi.
- Astro praleidžia tarpus tarp eilutėmis atskirtų elementų; kur tarpas svarbus – `{' '}` arba viena eilutė.

## Administravimas

- `public/admin/index.html` įkelia konkrečią „Sveltia CMS“ versiją su kontroline suma. Atnaujinant pakeisti abi vietas: versiją adrese ir `integrity` (`curl -s <adresas> | openssl dgst -sha384 -binary | openssl base64 -A`), tada išbandyti `/admin` ir perskaityti versijų pakeitimus.
- `skip_ci: false`: išsaugota publikuojama iškart, o mygtukas „Publish Changes“ siunčia `repository_dispatch` (`sveltia-cms-publish`).
- Failų vietos: nuotraukos – tik įrašo kataloge (`folders: [entry]`), PDF – tik `public/dokumentai` (`folders: [field, global]`). Be šių nuostatų naujienos PDF patektų tarp nuotraukų.
- Nuotraukos tekste – be antraštės ir nuorodos (`image_fields`): jas CMS rašo HTML žymomis, o tokių nuotraukų „Astro“ neapdoroja.
- Išbandyti be prisijungimo: `npm run dev` → `/admin/index.html` → „Work with Local Repository“ (Chrome arba Edge); po bandymo pakeitimus atšaukti.
- `papildymai.js` ranka išsaugotą metų grafiką pažymi `saltinis: rankinis`.

## Publikavimas

`.github/workflows/deploy.yml`: `push` į `main`, „Publish Changes“, rankinis paleidimas ir kasnakt 21:10 ir 22:10 UTC (po vidurnakčio Lietuvos laiku vasarą ir žiemą). Siunčiama tik į `main`, niekada `--force`, prieš tai – `git pull --rebase`, nes turinį gali būti pakeitęs administratorius.
