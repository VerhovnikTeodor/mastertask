# Integracija z orodjem za A/B testiranje (Microsoft Clarity)

## 1. Vzpostavitev okolja

- **Orodje:** Microsoft Clarity, projekt `zag4we6wah`. V aplikacijo je vključen prek npm paketa `@microsoft/clarity` (`frontend/src/lib/analytics.ts`).
- Clarity se naloži samo v produkcijskem buildu (`import.meta.env.PROD`). V razvoju (`npm run dev`) se dogodki izpišejo v konzolo brskalnika kot `[clarity] event …`, da jih lahko preverimo brez pošiljanja.
- CSP v `vercel.json` dovoli domene `*.clarity.ms` in `c.bing.com` (skripta, slike, `connect-src`).
- **Instanci:** A je izvirnik, B sta alternativni strani. Udeleženca na instanco usmerimo z vstopno povezavo:

  | Stran | Instanca A | Instanca B |
  |---|---|---|
  | Nastavitve | `https://mastertask-e8f4.vercel.app/a` | `https://mastertask-e8f4.vercel.app/b` |
  | Nova naloga | `https://mastertask-e8f4.vercel.app/a/nova-naloga` | `https://mastertask-e8f4.vercel.app/b/nova-naloga` |

## 2. Ločeno zbiranje podatkov za A in B

Podatke za instanci ločujemo na dva načina hkrati:

1. **Oznaka seje (custom tag).** Ob vsakem nalaganju strani aplikacija pokliče `Clarity.setTag('variant', 'a' | 'b')`. Vsaka seja je tako označena z instanco, v katero je bil udeleženec usmerjen, kar omogoča filtriranje posnetkov, toplotnih kart in nadzorne plošče po instanci.
2. **Dogodki s pripono variante.** Vsak dogodek A/B testa se pošlje kot `<dogodek>_a` ali `<dogodek>_b` (`trackAB` v `frontend/src/lib/variant.ts`). Tako lahko v *Smart events* in lijakih vsako instanco štejemo posebej, brez dodatnih filtrov.

Seja A/B testa se z `Clarity.upgrade('ab_test_<a|b>')` označi kot prednostna, da je Clarity pri vzorčenju ne izpusti.

## 3. Dogodki (Clarity API events)

| Dogodek | Kdaj se sproži | A | B |
|---|---|:-:|:-:|
| `settings_viewed_*` | odprtje strani Nastavitve | ✓ | ✓ |
| `settings_saved_*` | uspešno shranjevanje (A: »Shrani profil«, B: »Shrani spremembe«) | ✓ | ✓ |
| `preference_changed_*` | samodejno shranjena tema, gostota ali pogled | ✓ | – |
| `settings_discarded_*` | klik »Zavrzi« | – | ✓ |
| `settings_leave_warning_*` | opozorilo ob odhodu z neshranjenimi spremembami | – | ✓ |
| `settings_validation_error_*` | shranjevanje z neveljavnimi podatki (prazno ime ali priimek) | ✓ | ✓ |
| `task_composer_opened_*` | odprtje okna Nova naloga | ✓ | ✓ |
| `task_composer_more_options_*` | razširitev »Več možnosti« | – | ✓ |
| `task_composer_validation_error_*` | poskus ustvarjanja brez naslova | ✓ | ✓ |
| `task_composer_created_*` | naloga ustvarjena iz okna | ✓ | ✓ |
| `task_composer_cancelled_*` | okno zaprto brez ustvarjene naloge | ✓ | ✓ |

Ostali dogodki aplikacije (brez pripone) se beležijo kot prej, npr. `login`, `task_created`, `project_created`.

**Metrike, ki jih iz dogodkov izračunamo za vsako instanco:**
- uspešnost shranjevanja nastavitev: `settings_saved / settings_viewed`,
- število napak: `settings_validation_error`, `task_composer_validation_error`,
- opustitev: `task_composer_cancelled / task_composer_opened`,
- uporaba skritih polj v B: `task_composer_more_options_b / task_composer_opened_b`,
- čas med odprtjem in shranjevanjem: iz posnetkov seje (časovnica dogodkov).

## 4. Nastavitve v nadzorni plošči Clarity

1. **Segmenta.** *Filters → Custom tags → variant = a* → *Save as segment* z imenom »Instanca A«. Enako za `variant = b` (»Instanca B«). Pri obeh dodajte še filter *Date range* na obdobje testiranja.
2. **Smart events.** *Smart events → New smart event → API event*: izberite dogodke, npr. `settings_saved_a` in `settings_saved_b`, ter jih poimenujte (»Shranjene nastavitve – A« …). Za obisk strani dodajte *Page visit*, npr. URL vsebuje `/b/settings`.
3. **Lijaka.** *Funnels → New funnel*:
   - »Nastavitve A«: `settings_viewed_a` → `settings_saved_a`
   - »Nastavitve B«: `settings_viewed_b` → `settings_saved_b`
   - »Nova naloga A/B«: `task_composer_opened_*` → `task_composer_created_*`
4. **Primerjava.** *Dashboard*, *Recordings* in *Heatmaps* (stran `/settings` oz. `/b/settings`) odprite enkrat s segmentom »Instanca A« in enkrat z »Instanca B«.

Podatki se v *Recordings* pojavijo v nekaj minutah, v *Dashboard* in *Funnels* pa z zamikom do približno 2 ur.

## 5. Preverjanje prenosa podatkov

Prenos smo preverili s produkcijskim buildom (Clarity vklopljen) v avtomatiziranem brskalniku (Playwright):

- izvedli smo tok B (prijava prek `/b`, sprememba in shranjevanje nastavitev, »Več možnosti«, ustvarjanje naloge z Enter) in tok A (`/a`, »Shrani profil«, odprtje in preklic okna Nova naloga);
- prestregli smo zahteve na `l.clarity.ms/collect` in `a.clarity.ms/collect` ter dekodirali njihovo vsebino (gzip).

Rezultat: v poslanih podatkih so bili vsi pričakovani dogodki (`settings_viewed_a/b`, `settings_saved_a/b`, `task_composer_opened_a/b`, `task_composer_more_options_b`, `task_composer_created_b`, `task_composer_cancelled_a`, `task_created`, `login`) in oznaka `variant` z vrednostma `a` in `b`.

Dodatno preverjanje v Clarity: *Recordings* → filter *Custom tags: variant* → posnetek odprite in v časovnici na desni preverite dogodke.

## 6. Izvedba testiranja

1. Udeležence razporedite izmenično, npr. U01 = A, U02 = B, U03 = A …
2. Pred vsakim udeležencem odprite v novem zasebnem oknu povezavo instance iz tabele v točki 1 in ponastavite testni račun.
3. Udeleženec izvede naloge na obeh straneh (Nastavitve, Nova naloga); čas merite po obstoječem listu `meritve_casa_izvedbe.xlsx`.
4. Po testiranju v Clarity primerjajte segmenta »Instanca A« in »Instanca B« (lijaki, dogodki, posnetki, toplotne karte).
