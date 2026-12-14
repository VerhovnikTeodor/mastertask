# Razvoj alternativne strani (A/B)

Izvirni strani (instanca A) ostajata nespremenjeni. Za vsako od dveh izbranih podstrani smo izdelali duplikat z eno vsebinsko spremembo (instanca B). Obe instanci tečeta v isti produkcijski namestitvi na Vercelu, uporabnika pa na eno ali drugo usmerimo z vstopno povezavo.

## 1. Stran Nastavitve: en način shranjevanja s pasico »Neshranjene spremembe«

**Izvirnik (A), `/settings`.** Stran ima tri kartice: *Profil*, *Videz in delo* in *Geslo*. Kartici Profil in Videz uporabljata različen način shranjevanja:

- *Profil* (ime, priimek, delovno mesto, barva avatarja) se shrani šele ob kliku na **Shrani profil**.
- *Videz in delo* (tema, gostota prikaza, privzeti pogled) se shrani **samodejno ob vsakem kliku**, brez gumba in brez potrditve.

**Alternativa (B), `/b/settings`.** Profil in videz sta združena v **en obrazec z enim načinom shranjevanja**:

- Ob prvi spremembi se na dnu prikaže **pritrjena pasica** (*sticky save bar*) z napisom »Imate neshranjene spremembe«. Pasica našteje spremenjena polja (npr. »delovno mesto, tema, gostota prikaza«) in ponudi gumba **Shrani spremembe** in **Zavrzi**.
- Tema in gostota se med urejanjem takoj pokažeta kot **predogled**, shranita pa se šele skupaj z ostalimi spremembami. Ob zavrženju se povrnejo shranjene vrednosti.
- Shranjujemo lahko tudi s tipko Enter v polju ali z bližnjico **⌘S / Ctrl+S**.
- Ob odhodu s strani z neshranjenimi spremembami (klik na povezavo ali zaprtje zavihka) aplikacija **opozori** in vpraša, ali naj spremembe zavrže.
- Sprememba gesla ostaja ločena kartica z lastnim gumbom, ker zahteva potrditev s trenutnim geslom in odjavi druge seje.

**Utemeljitev.**

- **Doslednost (Nielsen, hevristika 4).** Na isti strani sta dva različna modela shranjevanja. Uporabnik mora za vsako polje ugibati, ali je sprememba že shranjena. Pri testiranju časa izvedbe je naloga zajemala oba dela strani (delovno mesto, barva, tema, gostota, pogled), zato se nedoslednost pozna neposredno na nalogi.
- **Vidnost stanja sistema (hevristika 1).** V A samodejno shranjevanje ne da nobene povratne informacije, razen da se tema spremeni. V B pasica ves čas kaže, ali in kaj ni shranjeno.
- **Nadzor in preprečevanje napak (hevristiki 3 in 5).** V A vsak klik na temo takoj spremeni račun. V B lahko uporabnik spremembe preizkusi in nato zavrže. Opozorilo pri odhodu prepreči, da bi spremembe profila neopazno izgubil, kar se v A lahko zgodi, če uporabnik pozabi klikniti »Shrani profil«.
- Vzorec pritrjene pasice za shranjevanje je uveljavljen v orodjih, kot sta GitHub (nastavitve repozitorija) in Shopify (administracija). Gre za zamenjavo UX vzorca (samodejno + ročno shranjevanje → enoten eksplicitni obrazec s kontekstualno pasico), ne za kozmetično spremembo.

**Pričakovani učinek:** manj napak, kot sta pozabljeno »Shrani profil« in nenamerno spremenjena tema, ter krajši ali vsaj enako dolg čas izvedbe, ker vse shranimo z enim dejanjem.

## 2. Obrazec Nova naloga: skrajšan tok s postopnim razkrivanjem

**Izvirnik (A).** Modalno okno »Nova naloga« (gumb v stranskem meniju, na nadzorni plošči, v projektu ali bližnjica `C`) naenkrat pokaže **9 polj**: naslov, opis, projekt, status, prioriteto, odgovorne, začetek, rok in oznake. Obvezen je le naslov. Vsa ostala polja imajo privzeto vrednost (trenutni projekt, prvi stolpec, srednja prioriteta) ali pa so neobvezna.

**Alternativa (B).** Isti modal s **skrajšanim tokom**:

- V ospredju je samo velik vnos **naslova** s pojasnilom »Obvezen je samo naslov. Ostalo lahko dopolnite tudi kasneje.«
- Najpogosteje uporabljene lastnosti so v eni vrstici kot **kompaktni gumbi (čipi)**: projekt, odgovorni, rok in prioriteta. Prikazujejo trenutno vrednost in se odprejo z enim klikom.
- Redkeje uporabljena polja (opis, status, začetek, oznake) so skrita pod **»Več možnosti«**. Ko je razdelek zaprt, oznaka pove, koliko teh polj je izpolnjenih.
- Naloga se ustvari s tipko **Enter** neposredno iz naslova, brez premikanja po obrazcu. Po ustvarjanju obvestilo ponudi gumb **Odpri** za dopolnitev podrobnosti.

**Utemeljitev.**

- **Reorganizacija uporabniškega toka.** Najpogostejši primer je hiter zajem naloge (»naslov + projekt«). V A mora uporabnik vizualno preleteti in preskočiti 8 polj, ki jih ne potrebuje. V B te korake odstranimo iz glavne poti, funkcionalnost pa ostane dosegljiva.
- **Postopno razkrivanje** (*progressive disclosure*) zmanjša kognitivno obremenitev in velikost obrazca (Hickov zakon: manj izbir pomeni hitrejšo odločitev), napredni uporabniki pa še vedno dosežejo vsa polja.
- **Estetika in minimalizem (hevristika 8).** Modal je manjši (velikost *md* namesto *lg*) in vizualno poudari edino obvezno polje.
- Vzorec »hitrega vnosa« s čipi lastnosti uporabljajo sodobna orodja za upravljanje nalog (npr. Linear, Todoist, Asana).

**Pričakovani učinek:** krajši čas ustvarjanja preproste naloge in manj interakcij (klikov in premikov fokusa). Spremljati pa je treba, ali uporabniki v B redkeje izpolnijo rok ali odgovorne, ker niso več na očeh.

## Objava in usmerjanje uporabnikov na A ali B

Obe instanci sta del iste aplikacije na Vercelu, zato ločena namestitev ni potrebna. Varianto določi **vstopna povezava**. Aplikacija si dodeljeno varianto zapomni v brskalniku (`localStorage`, ključ `mt-variant`), zato udeleženec ostane v svoji instanci tudi pri navigaciji po aplikaciji, osvežitvi ali ponovni prijavi.

| Povezava | Kaj naredi |
|---|---|
| `https://mastertask-e8f4.vercel.app/b` ali `/b/settings` | dodeli **B** in odpre alternativne Nastavitve |
| `https://mastertask-e8f4.vercel.app/b/nova-naloga` | dodeli **B** in odpre alternativno okno Nova naloga |
| `https://mastertask-e8f4.vercel.app/a` ali `/a/settings` | dodeli **A** in odpre izvirne Nastavitve |
| `https://mastertask-e8f4.vercel.app/a/nova-naloga` | dodeli **A** in odpre izvirno okno Nova naloga |
| `?ab=a` ali `?ab=b` na katerem koli naslovu | ročna zamenjava variante |

- Instanca B ima za Nastavitve svoj URL (`/b/settings`). Tudi neposredni vnos `/settings` udeležencu, ki mu je dodeljena B, prikaže stran B, tako da pot 1.a iz scenarija testiranja deluje v obeh instancah.
- Če udeleženec ob odprtju povezave ni prijavljen, se varianta dodeli že ob odprtju povezave, po prijavi pa ga aplikacija vrne na odprto povezavo (npr. Nastavitve B ali okno Nova naloga B).
- **Postopek pred vsakim udeležencem:** izvajalec odpre `/a` ali `/b` glede na razpored (npr. izmenično U01 = A, U02 = B …), nato ponastavi testni račun po navodilih iz lista za meritve.

**Analitika.** Vsaka seja se v Microsoft Clarity označi z oznako `variant = a | b`. V Clarity lahko tako filtriramo posnetke, toplotne karte in dogodke po instanci. Za primerjavo se beležijo dogodki:

- A: `profile_saved`, `preference_changed`
- B: `settings_saved`, `settings_discarded`
- obe: `task_created`

## Spremenjene datoteke

- `frontend/src/features/settings/SettingsPageB.tsx`: alternativne Nastavitve (nova)
- `frontend/src/features/tasks/CreateTaskModalB.tsx`: alternativni obrazec Nova naloga (nova)
- `frontend/src/lib/variant.ts`: dodelitev in pomnjenje variante A/B (nova)
- `frontend/src/App.tsx`: poti `/b/settings`, `/a/*`, `/b/*`
- `frontend/src/layout/AppShell.tsx`: glede na varianto prikaže obrazec A ali B in povezavo do Nastavitev
- `frontend/src/lib/analytics.ts`, `frontend/src/main.tsx`: oznaka variante in dogodki v Clarity
- `frontend/src/features/settings/SettingsPage.tsx`: brez spremembe vmesnika; samo izvoz dveh pomožnih komponent in beleženje dogodkov
- `frontend/src/styles/app.css`: slogi za pasico in hitri vnos
