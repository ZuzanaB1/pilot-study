# Data dictionary – hlavní studie (pilot)

Každý dokončený respondent = jeden soubor `<participant_id>.csv` v DataPipe.
Soubor má 7 řádků (jeden za každou stránku). **Pro analýzu stačí řádek `trial_kind = final_summary`**, který obsahuje všechny proměnné.
Skript `validate_data.py` z těchto řádků sestaví tabulku `data_wide.csv` (jeden řádek = jeden respondent).

Prázdná buňka = hodnota neexistuje (nikdy se nezapisuje „null“). Všechny otázky jsou povinné, takže u dokončeného respondenta nic nechybí; kontroluje to `integrity_ok`.

## Identifikace a technické proměnné (v každém řádku)

| Proměnná | Význam |
|---|---|
| `participant_id` | náhodné ID (16 znaků), zároveň název souboru |
| `study_version` | verze dotazníku, např. `pilot-2026-12-10-v1` |
| `test_mode` | `true` jen při `?test=1` (takové záznamy se neukládají) |
| `started_at`, `completed_at` | čas začátku a dokončení (ISO, UTC) |
| `reload_count` | kolikrát respondent stránku obnovil / znovu otevřel (0 = ani jednou) |
| `datapipe_condition` | podmínka přidělená DataPipe, 0–5 |
| `stim_assignment` | `datapipe` (nové přidělení) nebo `stored_reload` (po obnovení stránky zachován původní stimul) |
| `viewport_w`, `viewport_h` | velikost okna v px na začátku |
| `coarse_pointer` | `true` = dotyková obrazovka (mobil/tablet) |
| `user_agent` | prohlížeč a zařízení |
| `trial_kind` | typ stránky: `intro`, `demographics`, `bfi`, `instructions`, `stimulus_dv`, `suspicion`, `final_summary` |
| `rt`, `time_elapsed` | doba na stránce / od začátku (ms), standard jsPsych |

## Experimentální podmínka

| Proměnná | Hodnoty |
|---|---|
| `stim` | `A_O`, `A_C`, `A_N`, `B_O`, `B_C`, `B_N` (zobrazený příspěvek) |
| `topic` | `A` / `B` |
| `topic_name` | `zdravotnictvi` (A) / `byrokracie` (B) |
| `frame` | `O` / `C` / `N` |

Podmínka DataPipe → stimul: 0 = A_O, 1 = A_C, 2 = A_N, 3 = B_O, 4 = B_C, 5 = B_N.

## Sociodemografické a politické otázky

| Proměnná | Otázka | Kódování |
|---|---|---|
| `age` | Kolik je vám let? | `18-24`, `25-34`, `35-44`, `45-54`, `55-64`, `65+` |
| `gender` | Jste: | `zena`, `muz` |
| `edu` | Nejvyšší ukončené vzdělání | 1 Základní, 2 Střední bez maturity, 3 Střední s maturitou, 4 Vysokoškolské |
| `pol_interest` | Zájem o politiku | 1 Velmi se zajímám, 2 Docela se zajímám, 3 Příliš se nezajímám, 4 Vůbec se nezajímám (**vyšší = menší zájem**) |
| `pol_orient` | Politická orientace | 1 Levicová, 2 Spíše levicová, 3 Středová, 4 Spíše pravicová, 5 Pravicová |
| `party` | Nejbližší strana | `ANO`, `KDU_CSL`, `KSCM`, `MOTORISTE`, `ODS`, `PIRATI`, `PRISAHA`, `SOCDEM`, `SPD`, `STAN`, `ZELENI`, `TOP09`, `TRIKOLORA`, `JINA` (jiná), `ZADNA` (k žádné) |
| `party_attach` | Síla vazby ke straně | 0–10 (0 = Necítím žádnou vazbu, 10 = Cítím velmi silnou vazbu) |

## Test osobnosti (18 položek)

`bfi01`–`bfi18` = položky 1–18 v pořadí dotazníku, **surové odpovědi 1–5** (1 = Zcela nesouhlasím … 5 = Zcela souhlasím), **bez reverzního skórování** (podle zadání).

Klíč pro výpočet škál (podle obsahu položek; R = reverzně, tj. 6 − odpověď).
**Před analýzou ověřte proti oficiálnímu klíči BFI-2 / české verzi.**

| Škála | Položky |
|---|---|
| Svědomitost (C) | bfi01 R, bfi04 R, bfi07, bfi10, bfi13, bfi16 R |
| Negativní emocionalita (N) | bfi02, bfi05, bfi08 R, bfi11 R, bfi14 R, bfi17 |
| Otevřenost (O) | bfi03, bfi06 R, bfi09, bfi12 R, bfi15, bfi18 R |

Skóre škály = průměr 6 položek po reverzi.

## Závislé proměnné (stránka se stimulem)

| Proměnná | Otázka | Škála |
|---|---|---|
| `therm` | Q1 Pocitový teploměr | 0–100 (posuvník bez výchozí polohy) |
| `q2_trust` | Q2 Nedůvěryhodný – Důvěryhodný | 1–7 |
| `q2_comp` | Q2 Nekompetentní – Kompetentní | 1–7 |
| `vote` | Q3 Zvažování volby | 1–7 (1 = Velmi nepravděpodobné) |
| `persuasive` | Q4 „Tento příspěvek považuji za přesvědčivý.“ | 1–7 (1 = Zcela nesouhlasím) |
| `effective` | Q4 „…účinnou formu politické komunikace.“ | 1–7 |

## Kontrolní otázky

| Proměnná | Otázka | Škála |
|---|---|---|
| `suspicion` | Q5 Co podle vás bylo hlavním cílem tohoto dotazníku? | volný text (min. 2 znaky) |
| `mc_open` | Q6 Nové nápady, změnu a hledání nových řešení (O) | 1–7 (1 = Vůbec ne, 7 = Velmi silně) |
| `mc_consc` | Q6 Odpovědnost, plánování a důsledné plnění úkolů (C) | 1–7 |
| `mc_neuro` | Q6 Možná rizika, nejistotu a potřebu bezpečí a stability (N) | 1–7 |
| `realism` | Q7 Realističnost příspěvku | 1–7 (1 = Vůbec nepůsobil realisticky) |

## Doby vyplňování a další

| Proměnná | Význam |
|---|---|
| `rt_demographics`, `rt_bfi`, `rt_instructions`, `rt_stimulus`, `rt_suspicion`, `rt_check` | čas na jednotlivých stránkách (ms) – vhodné pro odhalení „proklikávačů“ |
| `zoom_opens_stimulus`, `zoom_opens_check` | kolikrát si respondent příspěvek zvětšil |
| `integrity_ok` | `true` = všechny proměnné vyplněné a v rozsahu |
| `missing_fields` | seznam chybějících proměnných (u dokončených prázdné) |

## Nedokončení respondenti

Když respondent dotazník opustí, DataPipe po ~10 minutách uloží rozpracovaná data jako `<participant_id>.partial.json` (pokud máte zapnuté ukládání rozpracovaných odpovědí). Validátor je jen spočítá; do analýzy nevstupují.
