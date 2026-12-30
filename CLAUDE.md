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
| `npm run priminimas` | parodo, kokį priminimą el. paštu šiandien parašytų; nieko nesiunčia. Kita diena – `SIANDIEN=2026-12-30` |

Prieš siunčiant: `npm run build`. Pakeitus kodą ar išvaizdą – dar `npm run check`, `npm test`, `npm run test:ekranai`. `npm run check` nepaleisti kartu su kūrimu: „Astro“ juose naudoja bendrą `.astro/`.

## Struktūra

```
src/content/      turinio kolekcijos (naujienos, renginiai, dokumentai, albumai, atlieku-grafikai, puslapiai)
src/data/         nustatymai: atliekos, atlieku-rusys, vanduo, kontaktai, svetaine; atlieku-patikra – rašo importas;
                  kontaktu-nuotraukos/ – kontaktinių asmenų ir valdybos narių nuotraukos
src/content.config.ts   kolekcijų schemos
src/lib/          logika be naršyklės ir be „Astro“ priklausomybių (išskyrus irasai.ts) – ją tikrina testai
src/scripts/      naršyklės skriptai (be jų nerodoma tik savaitės lenta ir dienos žymėjimai); diena.ts – kuri diena
                  šiandien, įterpiamas į patį HTML; bukle.ts – būklės puslapis; rodiklis.ts ir ikelimai.ts –
                  administravimo langui (/admin/rodiklis.js, /admin/ikelimai.js)
src/pages/admin/  būklės puslapis /admin/bukle/, busena.json, administravimo lango skriptai
src/styles/       sernai.css – dizaino etalonas; papildymai.css – tai, ko etalone nėra; sriftai.css
public/admin/     „Sveltia CMS“ langas, jo nustatymai ir pati CMS (sveltia-cms-<versija>/)
public/dokumentai/      įkelti PDF
scripts/          grafiko importas ir sprendimas, ar šį kartą tikrinti; priminimas el. paštu; talpos saugiklis; nuorodų patikra
tests/            *.test.ts – vienetų testai, *.ekranai.ts – „Playwright“ (diena – pasenęs puslapis, bukle –
                  būklės puslapis ir administravimo langas; cms.ts – pakeisti duomenys jiems)
tests/pavyzdziai/ įrašyti šaltinio atsakymai ir bandomasis turinys (išgalvotas)
.github/workflows/  deploy.yml – testai, kūrimas, publikavimas; naktinis.yml – savaitinis planas; priminimas.yml –
                  kasdienis priminimas apie atliekų išvežimą
```

## Turinio modelis

- Laukas keičiamas trijose vietose kartu: `src/content.config.ts` (arba `src/lib/duomenys.ts`), `public/admin/config.yml` ir jį rodantis puslapis.
- Schemos tyčia atlaidžios: valdybos nario klaida neturi sustabdyti kūrimo. Netinkama reikšmė laikoma neįvesta, įrašas be pavadinimo ar datos, dingęs PDF ar nuotrauka praleidžiami, o apie tai įspėjama (`ispeti()`; „Actions“ lange – geltonas pranešimas).
- Nuotraukos laikomos prie kolekcijos (`src/content/<kolekcija>/nuotraukos/`), miniatiūros sukuriamos kuriant. PDF – `public/dokumentai/`. Kontaktų nuotraukos – `src/data/kontaktu-nuotraukos/` (žr. „Kontaktų nuotraukos“).
- Iš `public/dokumentai/` publikuojami tik failai, į kuriuos nurodo bent vienas sukurtas puslapis (sąrašas, priedas, nuoroda tekste). Kiti iš `dist/` pašalinami, o jų vardai išvedami „Actions“ lange (`src/lib/publikuojami-dokumentai.ts`). Taip ištrinto įrašo dokumentas nebeatsidaro tiesiogine nuoroda. Repozitorijoje failai lieka – ten jų automatiškai netrinti.
- Naujienos ir renginio failo vardas – `YYYY-MM-DD-pavadinimas`; jis yra ir puslapio adresas, todėl vėliau nekeičiamas.
- Laisvo puslapio (`puslapiai`) vardas negali sutapti su esamu skyriumi – toks praleidžiamas.
- Telefonai rodomi taip, kaip surenkami: „+370 646 92112“, kad ir kaip būtų įvesti (`src/lib/telefonas.ts`). Dedami tik per `Telefonas.astro`: jis prideda „Tel.“ (ne nuorodos dalis) ir neleidžia numerio laužyti. Turinyje įvestų numerių netaisyti; straipsnių tekste numeriai neperrašomi.
- Kabutės lietuviškos: „…“. Neskaidomus tarpus („14 d.“, brūkšniai) deda `tarpai()` iš `src/lib/tekstas.ts`; straipsnių tekstui – `astro.config.mjs` įskiepis.

## Testai

- `npm test` vykdomas ir „Actions“ prieš kiekvieną publikavimą: nepraėjus – nepublikuojama. Todėl testai negali priklausyti nuo to, ką galima pakeisti per `/admin` (`src/content`, `src/data`, `public/dokumentai`), nuo šios dienos datos ir nuo tinklo. Turinį imti iš `tests/pavyzdziai/turinys`, datą perduoti.
- Jei po kodo pakeitimo testai nepraėjo, stovi ir administratoriaus publikavimas – taisyti iškart.
- Ekranų testai „Actions“ nevykdomi – juos paleisti vietoje. Bandomoji svetainė sukurta sezono metu; Tvarkaraščiai ne sezono metu – `/ne-sezonas/tvarkarasciai/` (`tests/serveris.mjs`).

## Datos

- „Šiandien“ – visada `Europe/Vilnius`. Datos – tekstai `YYYY-MM-DD`, skaičiuojama tik per `src/lib/datos.ts`.
- **Kuri diena šiandien, nustato lankytojo naršyklė** (`src/scripts/diena.ts`), todėl puslapis teisingas, kad ir kada sukurtas, ir dėl datos svetainės perkurti nereikia. Sukurtame HTML niekas neteigia, kuri diena šiandien (tai tikrina `tests/kurimas.test.ts`); jame tik duomenys (`#lentos-duomenys`) nuo savaitės prieš kūrimą iki grafiko pabaigos.
- Neteisinga diena neturi pasirodyti nė akimirkai, net jei `/_astro/*.js` vėluoja. Todėl `diena.ts` yra pačiame HTML (`Maketas.astro`, `src/lib/iterpiamas-skriptas.ts`) ir vykdomas sinchroniškai. Dedant naują nuo dienos priklausančią dalį:
  1. HTML sukurti tokį, koks tinka be „JavaScript“, ir dalį pažymėti `data-laukia` – kol skriptas jos nesutvarkė, ji nerodoma;
  2. iškart po jos dėti `<Siandien />` (pirmajai lentos daliai – `<Siandien lenta={lenta} />` su duomenimis);
  3. `<Maketas diena>`;
  4. sutvarkyti ją `diena.ts` funkcijoje `tikslinti()`, skaičiavimus laikant `src/lib/savaite.ts`, `datos.ts`, `atliekos.ts`.
- Savaitės lenta – šiandiena ir šešios tolesnės dienos (`savaite()`), praėjusių dienų joje nėra. Ji gali prasidėti bet kurią savaitės dieną, todėl dienos vardas, vandens laikas ir raudona spalva imami pagal datą (`savaitesDiena()`), ne pagal langelio numerį. Mėnesio pavadinimas – tik prie mėnesio pirmosios dienos ir tik jei ji ne šiandiena; ekrane iki 352 px žodis „mėn.“ nerodomas (`day__month-word`), kad tilptų šalia dienos vardo.
- Švenčių dienos – `src/lib/sventes.ts` (Darbo kodekso 123 str. 1 d.); pasikeitus įstatymui, taisoma tik ten. Velykos, Motinos ir Tėvo diena skaičiuojamos. Rodomos tik savaitės lentoje: šventės ir sekmadienio pavadinimas ir skaičius raudoni (`is-holiday`), šventės pavadinimas – pirma langelio eilutė. Ar savaitė rami, nuo švenčių nepriklauso. Tuščios dienos langelyje sąrašo nėra.
- Praėjusių mėnesių eilutes Tvarkaraščiuose (`is-past`), kaip ir `is-now` bei `is-next`, pažymi naršyklė. Vandens lentelė ne sezono metu prislopinama kuriant (`is-off`): sezonas – ne data, o nustatymas, todėl kūrimo režimo `?sezonas=` šios dalies nekeičia.
- `data-lenta` – rodoma tik nustačius dieną, `data-be-lentos` – tik nenustačius. Jei skriptas neveikia arba įrašytų duomenų šiandienai nebepakanka (`pakanka()`), pagrindiniame puslapyje rodomas atsarginis sakinys, o Tvarkaraščiai – be žymėjimo.
- Paprasto Astro `<script>` tam nenaudoti: „Astro“ jį paverčia `type="module"`, o toks vykdomas tik perskaičius visą puslapį.
- Kitą dieną pasižiūrėti galima taip: kūrimo režime `/?diena=2026-07-27&sezonas=taip`; kuriant – aplinkos kintamieji `SIANDIEN=2026-07-27 SEZONAS=taip` (tada diena užfiksuojama ir naršyklėje).
- Metus poraštėje pataiso `svetaine.ts`, nes ji yra visuose puslapiuose, o `diena.ts` – tik kai kuriuose. Rodoma diena abiem – iš `src/scripts/siandien.ts`.
- Iki kito kūrimo nepasikeičia tik metai prie praėjusių metų renginių – jie dienos neteigia.

## Nuotraukos

- Koduojama kuo mažiau: nuo to priklauso ir kūrimo trukmė, ir užimama vieta. `/admin` nuotrauką sumažina iki 1600 px (kokybė 80), ir šis failas publikuojamas neperkoduotas – jis rodomas peržiūroje. Kuriant pridedamos tik miniatiūros. Dydžiai ir jų pagrindimas – `src/lib/nuotraukos.ts`.
- `getImage()` kviesti tik su `layout: 'none'`: kitaip „Astro“ dėl bendros `constrained` nuostatos sukuria visą dydžių rinkinį. `<Image>` albumams nenaudoti – `Nuotrauka.astro`.
- Išmatuota (2026-12-29, 1600 px nuotraukos): viena su miniatiūromis užima 279 KB, 1000 nuotraukų be podėlio sukuriama per 49 s, su podėliu – per 12 s. Pakeitus dydžius ar kokybę, permatuoti ir pataisyti `NUOTRAUKOS_KOEFICIENTAS` ir `NUOTRAUKOS_PEDSAKAS` (`src/lib/bukle.ts`).
- Sukurtos miniatiūros tarp kūrimų laikomos „Actions“ podėlyje (`withastro/action`, išsaugoma iškart po sėkmingo kūrimo). „GitHub“ podėlį ištrina, jei jis nenaudotas 7 dienas arba visi viršija 10 GB – tada kitas kūrimas vieną kartą trunka ilgiau. Savaitinis darbas jį paprastai išlaiko gyvą; papildomų planinių darbų tam nekurti. `prebuild` trina tik turinio podėlį (`data-store.json`), ne nuotraukų.

## Kontaktų nuotraukos

- `src/data/kontaktai.yml`: `asmenys[].nuotrauka` ir `valdyba[].nuotrauka`, abi neprivalomos. `valdyba` – objektai (`vardas`, `pareigos`, `nuotrauka`); senas pavidalas – tekstų sąrašas – irgi suprantamas (`nariai` faile `duomenys.ts`), nes tokį gali įrašyti seniau atidarytas administravimo langas.
- Kol sąraše nuotraukos neturi niekas, jis rodomas be portretų. Pridėjus bent vieną, visi to sąrašo žmonės gauna vienodo dydžio rėmelį: neturintys nuotraukos – inicialus. Asmenys ir valdyba sprendžiami atskirai (`suPortretais()`, `kontaktai.astro`).
- Iškarpas 4:5 daro `src/lib/portretai.ts`, publikuoja `src/pages/portretai/[failas].webp.ts`, dydžiai – `PORTRETO` (`nuotraukos.ts`). „Astro“ paveikslėliai čia netinka: jie nemoka palikti 30 % nuo viršaus, o sugadintas failas sustabdytų kūrimą. Vietoj jo rodomi inicialai ir įspėjama.
- Įkeltas failas nepublikuojamas – tik iškarpos be metaduomenų, vardu iš turinio atspaudo (žmogaus vardo adrese nėra). Nuotrauka, kurios niekas nerodo, nepublikuojama visai.
- Pašalinus nuotrauką iš įrašo, jos failas lieka repozitorijoje. Ištrinti: `/admin` → „Assets“ → „All Assets“. „Git“ istorijoje failas lieka ir tada.
- Portretai – papuošimas prie vardo: `alt=""`, inicialai `aria-hidden`. Spaudinyje jų nėra.
- Bandomieji puslapiai (`tests/serveris.mjs`): `/kontaktai/` – be nuotraukų, `/dalis/kontaktai/` – dalis su jomis, `/visi/kontaktai/` – visi. Testuose – tik piešiniai, ne žmonių nuotraukos.

## Talpa ir būklė

- `dist/` gali užimti ne daugiau kaip `TALPOS_RIBA` (980 MB; „GitHub Pages“ leidžia 1 GB). Visos ribos, būsenos ir jų tekstai – `src/lib/bukle.ts`.
- Kūrimo gale `astro.config.mjs` integracija `svetainesTalpa` suskaičiuoja `dist/` ir įrašo `admin/busena.json`: dydžius (nuotraukos, dokumentai, visa kita), kiekius, atliekų patikros baigtį, domeno datą. Failas viešas – asmens duomenų į jį nedėti. Ši integracija turi likti paskutinė.
- `scripts/talpa.mjs` („Ar svetainė telpa“) viršijus ribą darbą baigia klaida ir nepublikuojama; lankytojams lieka ankstesnė versija. Ištrynus albumų ar dokumentų įrašus, kitas išsaugojimas publikuojamas pats. Vien ištrynus failą „Assets“ lange, vietos nepadaugėja: nenaudojami failai ir taip nepublikuojami.
- Kai baigiasi vieta (≥ 90 %), kūrimas trunka ilgiau nei pusę leisto laiko arba iki domeno pabaigos liko mažiau nei 30 dienų, raudonuoja tik planinis savaitinis darbas, ir tik jau publikavus („Svetainės būklė“). Išsaugojimai dėl to neraudonuoja.
- `LAIKO_RIBA` turi sutapti su `deploy.yml` darbo „Kūrimas“ `timeout-minutes` (tikrina testas).
- `/admin/bukle/` ir rodiklis publikavimo būseną sužino iš viešos „GitHub“ API be rakto (60 užklausų per valandą iš vieno adreso), todėl užklausų nedauginti. Būklės puslapiui, kai viskas gerai, jų trys: paskutiniai paleidimai (publikavimas ir priminimai), darbų būsenos (savaitinis ir priminimų), saugyklos dydis. Tą patį atsakymą kelioms eilutėms duoda `imtiKarta()`. Naujo šaltinio nesėkmė neturi paslėpti kitų.
- Darbų ir žingsnių vardai („Kūrimas“, „Publikavimas“) ir pranešimo antraštė `VIRSYTA_ANTRASTE` skaitomi per API (`src/lib/github.ts`) – keičiant pataisyti ir ten.
- Saugiklį išbandyti: „Savaitinis atnaujinimas“ → „Run workflow“ → „talpa viršyta“ (į grafiko šaltinį nesikreipiama), po to paleisti dar kartą su „ne“.

## Atliekų grafikas

- Į gargzdusvara.eu kreipiamasi kartą per savaitę – planiniame paleidime naktį iš sekmadienio į pirmadienį, ranka paleidus darbą ir siuntimu (`push`) pakeitus `src/data/atliekos.yml` (lyginama siuntimo pradžia su pabaiga, todėl įrašų gali būti keli). Sprendžia `scripts/ar-tikrinti-grafika.mjs`.
- Administratorius patikrinimo paprašo nustatymų lauku `patikrinti_dabar`: „Now“ → „Save“. Reikšmės niekas neskaito, svarbus tik failo pasikeitimas.
- Siuntimas, kuriame pasikeičia `src/data/atliekos.yml`, visada paleidžia patikrą. Jei failą keičia ne administratorius, o kūrėjas ir kreiptis į šaltinį nereikia: šį failą įrašyti ir išsiųsti atskirai, žinutės gale – `[skip ci]` (toks siuntimas darbo nepaleidžia), o likusius pakeitimus – kitu siuntimu.
- Laukas `priminimas` („Priminimas išvežimo išvakarėse“) rodomas po artimiausio išvežimo sakiniu (`data-priminimas`) tik tada, kai tas išvežimas rytoj (`isvezimoPriminimas()`); tuščias – nerodomas.
- Importo įrašas siunčiamas su `GITHUB_TOKEN` ir keičia tik `src/content/atlieku-grafikai` ir `src/data/atlieku-patikra.yml`, todėl ciklo nesukelia.
- Turimų duomenų importas neperrašo, jei rūšies užklausa nepavyko, datų negauta arba einamiesiems ar būsimiems metams jų perpus mažiau. Praėję metai – archyvas.
- Nesulaukus suprantamo atsakymo (ryšys, laikas, HTTP klaida, ne JSON) užklausa kartojama iki 2 kartų, o kitų rūšių nebeklausiama – blogiausiu atveju 3 užklausos. Pati patikra niekur nekartojama: kitas bandymas – kitą pirmadienį arba paprašius.
- Nepavykus patikrai (skripto išėjimo kodas 1) arba grafiko įrašymui, svetainė publikuojama, o po to darbas „Atliekų grafiko patikra“ (`deploy.yml` gale) paleidimą padaro raudoną – „GitHub“ išsiunčia laišką. Todėl nesėkme laikyti tik tai, ką kažkas turi sutvarkyti; būsena, galinti kartotis kas savaitę be gedimo, rašoma į `pastabos`: šaltinis nebeskelbia rūšies, kurios būsimų datų ir svetainėje nėra; naujų metų grafikas dar nepaskelbtas; kitų metų grafikas iš anksto suvestas ranka.
- Jei šaltinis datų pagrįstai sumažino perpus ar nustojo skelbti rūšį, svetainėje dar turinčią būsimų datų: išjungti „Atnaujinti automatiškai“, pataisyti metų grafiką, vėl įjungti. Kita patikra sutaps, ir grafikas vėl taps automatinis.
- `src/data/atlieku-patikra.yml` – paskutinės sėkmingos patikros data („Grafikas patikrintas …“). Įrašoma pasikeitus duomenims arba kai senesnė nei 28 d. Atskirame faile, kurio `/admin` nežino, kad išsaugant nustatymus nedingtų. Ranka tvarkomam grafikui rodoma „Duomenys atnaujinti …“.
- Nesėkmę išbandyti nesikreipiant į šaltinį: „Savaitinis atnaujinimas“ → „Run workflow“ → „grafikas neveikia“ arba `SB_GRAFIKO_ADRESAS=https://neveikia.invalid/ npm run grafikas`.
- Tipas `plastikas_popietius` šaltinyje parašytas su klaida – taip ir siunčiama.
- Šaltinio neapkrauti: 4 užklausos per patikrą, tik `vietove` iš nustatymų. Testai naudoja įrašytus atsakymus (`tests/pavyzdziai/`).
- Išjungus „Atnaujinti automatiškai“, grafikas pildomas ranka per `/admin`.

## Priminimas el. paštu

- `priminimas.yml` kasdien 16:50 Lietuvos laiku paleidžia `scripts/priminimas.mjs`. Jei rytoj išvežimas, jis parašo komentarą priminimų įraše („Issue“), o „GitHub“ apie jį praneša laišku. Pašto paslaugos, slaptažodžių ir papildomų raktų nėra – užtenka darbo rakto su `issues: write`.
- Kada ir ką rašyti – `src/lib/priminimas.ts`. Grafiką ir nustatymus skaito `priminimoDuomenys()` tomis pačiomis schemomis kaip svetainė. Skirtumas vienas: neperskaitytas failas čia – klaida (raudonas darbas), o kuriant svetainę – tik įspėjimas.
- Laiškas ateina ne todėl, kad savininkas stebi repozitoriją (jis nestebi), o todėl, kad komentare paminėtas (`@…`) ir yra įrašo vykdytojas. Paminėjimo iš teksto neišimti. Adresas – paskyros savininko „GitHub“ pranešimų nustatymuose. Tema – „Issue“ pavadinimas; jį pakeitus `priminimas.ts`, esamas įrašas nepasikeičia.
- Įrašas vienas ir ilgalaikis, randamas pagal žymą `priminimas`; uždarius įrašą arba nuėmus žymą, kitą kartą sukuriamas naujas. Jis užrakintas, kad pašaliniai negalėtų rašyti laiškų valdybai; darbo raktas užrakintame įraše komentuoti gali (išbandyta 2026-12-29).
- Įrašo ieškoma GraphQL užklausa: REST sąraše ką tik sukurtas įrašas atsirado tik po 4–6 s.
- Antro laiško apie tą patį išvežimą nėra: komentare yra nematoma žyma `<!-- priminimas:2026-12-31 -->`, o darbai vykdomi po vieną (`concurrency`). Todėl nepavykusį darbą galima drąsiai paleisti iš naujo. Savaime jis nekartojamas.
- Tekstai ir jungiklis – „Atliekų grafiko nustatymai“: `priminimas` (sakinys, kas darytina; tas pats kaip svetainėje) ir `priminimas_el_pastu` (jei lauko nėra – įjungta).
- Bandyti: „Priminimas apie atliekų išvežimą“ → „Run workflow“. „tik parodyti“ – tekstas darbo santraukoje, laiško nėra; „bandymo laiškas“ – tikras laiškas valdybai apie artimiausią išvežimą, tikro priminimo jis neužkerta. Be reikalo nesiųsti.
- „GitHub“ planinį darbą pradeda vėliau, nei nurodyta, o kartais praleidžia. Rytojus skaičiuojamas nuo tikrosios paleidimo valandos.

## Išvaizda

- `src/styles/sernai.css` – dizaino etalono kopija, jos nekeisti. Papildymai – `papildymai.css`, tais pačiais kintamaisiais.
- Trys pakopos: telefonas (iki 48rem), planšetė stačiai (iki 62rem), kompiuteris. Tikrinama nuo 320 px; ir ten antraščių žodžiai nelaužomi, o atliekų lentelė telpa be slinkimo.
- Meniu punktai – `Antraste.astro`; „Pradžia“ aktyvi tik pačiame `/`. Nuo 993 px visi septyni telpa vienoje eilutėje šalia logotipo (atsarga ~25 px) – pridėjus aštuntą, mažinti tarpus. Mygtuko užrašai „Meniu“ ir „Uždaryti“ abu yra HTML vienoje vietoje, matomą parenka CSS pagal `aria-expanded`, todėl plotis nesikeičia.
- Tvarkaraščių inkarai `#atliekos` ir `#vanduo` – ant viso skyriaus, nes praėjusių metų grafikas su savo antrašte paslepiamas.
- Kontaktų kortelės greta naudoja bendras eilutes (`subgrid`): pareigos, vardas, telefonas, pastaba (`span 4`), o su nuotraukomis (`people--portraits`) pirmoji dar ir portretas (`span 5`, `papildymai.css`). Pridedant eilutę, pataisyti abi.
- Liečiami valdikliai – ne mažesni kaip 44 px. Kas neveikia be JavaScript, žymima klase `js-only`.
- Viešuose puslapiuose – jokių išorinių užklausų, slapukų ir naršyklės saugyklos, todėl slapukų pranešimo nėra (tikrina `isvaizda.ekranai.ts`). „Facebook“ įkeliamas tik paspaudus. Į „GitHub“ API kreipiasi tik būklės puslapis ir rodiklis.
- Spausdinimui – atskiri A4 lapai (`Lapas.astro`), ekrane nematomi.
- Astro praleidžia tarpus tarp eilutėmis atskirtų elementų; kur tarpas svarbus – `{' '}` arba viena eilutė.

## Administravimas

- „Sveltia CMS“ laikoma `public/admin/sveltia-cms-<versija>/`, kad langas veiktų ir sutrikus `unpkg.com`. CMS konsolėje primena apie naujesnę versiją – tai ne klaida. Atnaujinti:
  1. perskaityti versijų pakeitimus, atsisiųsti paketą: `npm pack @sveltia/cms@<versija>` (laikiname kataloge) ir sutikrinti jo sumą su `npm view @sveltia/cms@<versija> dist.integrity`;
  2. sukurti naują katalogą: `dist/sveltia-cms.js`, visas `dist/chunks/` (be `.map`) ir `LICENSE.txt`; senąjį ištrinti;
  3. `index.html` pakeisti versiją adrese ir `integrity` (`openssl dgst -sha384 -binary sveltia-cms.js | openssl base64 -A`);
  4. jei CMS prašo kitos „Immutable“ ar „Transliterate“ versijos (pasako `npm test`), pakeisti ir ją: katalogą šalia CMS ir `importmap`;
  5. `npm test`, `npm run test:ekranai`, tada išbandyti `/admin` prisijungus.
- `.gitattributes` CMS failams draudžia keisti eilučių pabaigas – kitaip nesutaptų kontrolinė suma ir langas neatsidarytų.
- Iš svetimų serverių CMS vis dar siunčiasi šriftus, ženklų šriftą ir retai naudojamas bibliotekas, o `unpkg.com` klausia, ar yra naujesnė versija (išjungti negalima). Viso to nepasiekiant langas veikia, tik vietoj ženklų matomi jų vardai. „Immutable“ laikoma vietoje, nes be jos nevykdomas `papildymai.js`.
- CMS rodoma elemente `#nc-root`, po juo – talpos rodiklio juostelė (`src/scripts/rodiklis.ts`). Su CMS ji nesusieta: neatpažinusi lango ar negavusi duomenų, tiesiog nerodoma.
- `src/scripts/ikelimai.ts` neleidžia išsaugoti įrašo, kurio nauji failai netilptų. Naudojamas CMS `registerValidator`; „Assets“ lange įkeliamiems failams CMS tokio patikrinimo neturi. Nežinant talpos – išsaugoti leidžiama.
- Sąrašo santraukoje skaičių rašyti `{{slug}}`, ne `{{metai}}`: skaičiaus lauką CMS rodo su skyrikliu („2,027“).
- `skip_ci` nenurodyta tyčia: kiekvienas išsaugojimas publikuojamas, o mygtukas yra vienas – „Save“. Nurodžius bet kurią reikšmę, atsirastų „Publish Changes“ ir „Save without Publishing“, o mygtukas vadintųsi kitaip – tada taisyti ir užuominas.
- Išjungta tai, ko valdybos nariui nereikia: peržiūra, antra skiltis, „AI Assistant“, adreso (`slug`) keitimas. „Save as Template…“ konfigūracija nepaslepiama.
- Pakeitus lauko pavidalą, jau atidarytas langas dirba su sena konfigūracija, kol neperkraunamas: nesuprasto lauko nekeičia, bet jį redaguojant įrašo seną pavidalą vietoj viso sąrašo. Todėl schema turi suprasti abu, o administratoriui pasakyti langą perkrauti.
- Jungikliai (`boolean`) – su `required: false`, kitaip jie pažymimi raudona žvaigždute. Išjungtas jungiklis vis tiek įrašomas kaip `false`.
- Failų vietos: nuotraukos – tik įrašo kataloge (`folders: [entry]`), PDF – tik `public/dokumentai` (`folders: [field, global]`), kontaktų nuotraukos – tik `src/data/kontaktu-nuotraukos` (`folders: [field]`; ten jos sumažinamos iki 800 px). Be šių nuostatų naujienos PDF patektų tarp nuotraukų.
- Nuotraukos tekste – be antraštės ir nuorodos (`image_fields`): jas CMS rašo HTML žymomis, o tokių nuotraukų „Astro“ neapdoroja.
- Išbandyti be prisijungimo: `npm run dev` → `/admin/index.html` → „Work with Local Repository“ (Chrome arba Edge); po bandymo pakeitimus atšaukti. Testuose tą patį daro `atidarytiVietineSaugykla()` (`tests/cms.ts`): katalogas – naršyklės failų sistemoje, todėl atšaukti nieko nereikia.
- Įrašų žinutės: bendros (`backend.commit_messages`) skirtos vieno failo skiltims, kolekcijos naudoja savo (`&zinutes`). Vieno failo skilčiai `{{collection}}` virsta žodžiu „Failai“ naršyklės kalba, todėl ten jo nėra. Naujai kolekcijai pridėti `commit_messages: *zinutes`.
- `papildymai.js` ranka išsaugotą metų grafiką pažymi `saltinis: rankinis`.

## Publikavimas

- `deploy.yml` – `push` į `main`, rankinis paleidimas ir iškvietimas iš `naktinis.yml`. Eiga: testai → (jei reikia) atliekų grafikas → kūrimas → ar telpa → publikavimas → (nepavykus grafiko patikrai, o planiniame darbe – ir kai reikia dėmesio būklei) pažymėjimas nepavykusiu.
- `naktinis.yml` („Savaitinis atnaujinimas“) – pirmadienį 00:10 Lietuvos laiku (`timezone: Europe/Vilnius`) iškviečia `deploy.yml`: grafiko patikra → kūrimas → publikavimas. Failo vardas likęs iš tada, kai darbas buvo vykdomas kasnakt; jo nekeisti, nes „Actions“ sąraše atsirastų naujas darbas, o senasis liktų. Iškviestas darbas mato iškvietėjo įvykį – `schedule`, ne `workflow_call`.
- Laišką apie nepavykusį planinį darbą gauna tas, kas paskutinis keitė `cron` eilutę arba vėl įjungė išjungtą darbą. Todėl po to, kai `naktinis.yml` ar `priminimas.yml` įjungia „Savaitinio darbo patikra“ (tai daro „github-actions“, ne žmogus), jį verta ranka išjungti ir įjungti prisijungus kaip SB-Sernai. Patiems priminimams tai įtakos neturi.
- `schedule` į `deploy.yml` nekelti. Po 60 dienų be veiklos „GitHub“ viešoje repozitorijoje išjungia visą darbą, kuriame yra `schedule`, tad po ramios žiemos nebeveiktų ir publikavimas išsaugojus. Išjungtus `naktinis.yml` ir `priminimas.yml` po pirmo siuntimo vėl įjungia `deploy.yml` darbas „Savaitinio darbo patikra“. Naują darbą su `schedule` įrašyti ir ten.
- `queue: max` reikalingas: be jo laukiantis darbas atšaukiamas atsiradus naujesniam, ir prašymas patikrinti grafiką dingtų.
- Siunčiama tik į `main`, niekada `--force`, prieš tai – `git pull --rebase`, nes turinį gali būti pakeitęs administratorius.
