# Hlavní studie – pilotní verze dotazníku

Soubory v této složce = celý web dotazníku (GitHub Pages).

| Soubor | K čemu je |
|---|---|
| `index.html` | stránka, která načte knihovny |
| `experiment.js` | celý dotazník, texty a logika |
| `style.css` | vzhled (mobil i počítač) |
| `A_O.png` … `B_N.png` | 6 stimulů |
| `DATA_DICTIONARY.md` | popis všech proměnných v datech |
| `validate_data.py` | kontrola a sloučení stažených dat |

## 1. Úložiště dat (nová složka)

Ano, založte **novou složku**, aby se pilotní data nemíchala s pretestem. Na stejném místě jako u pretestu (pokud jste měla Google Drive, tak novou složku na Disku, např. `Diplomka – pilot data`).

## 2. Nový experiment v DataPipe (pipe.jspsych.org)

1. **New experiment**, název např. `Hlavní studie – pilot`.
2. Propojte ho s novou složkou (OSF / Google Drive, stejně jako u pretestu).
3. **Enable data collection** zapnout.
4. **Enable condition assignment** zapnout, **Number of conditions = 6**. (Bez toho dotazník nedostane stimul.)
5. Pokud chcete i nedokončené odpovědi, zapněte ukládání rozpracovaných dat (session / partial data), stejně jako u pretestu.
6. **Psych-DS metadata vypnout** (jinak ukládání trvá desítky sekund).
7. Zkopírujte **Experiment ID** (12 znaků).

V `experiment.js` nahoře přepište:

```js
const DATAPIPE_EXPERIMENT_ID = "DOPLNIT";   // ← sem vložte ID z DataPipe
```

Dokud tam je `DOPLNIT`, ostrá verze se nespustí (zobrazí „Dotazník zatím není spuštěn“), testovací režim ale funguje.

## 3. Nový GitHub repozitář

1. GitHub → **New repository**, např. `pilot` (Public).
2. **Add file → Upload files**, nahrajte všechny soubory z této složky (bez podsložek). **Commit changes**.
3. **Settings → Pages** → Source: *Deploy from a branch*, Branch: `main`, složka `/ (root)` → **Save**.
4. Po 1–2 minutách běží na `https://zuzanab1.github.io/pilot/`.

Vlastní adresa (volitelné): doména `vyzkumkomunikace.cz` už patří pretestu, takže pro pilot použijte subdoménu, např. `pilot.vyzkumkomunikace.cz`:
- ve Forpsi DNS přidejte záznam **CNAME**: název `pilot`, hodnota `zuzanab1.github.io`
- v repozitáři **Settings → Pages → Custom domain** napište `pilot.vyzkumkomunikace.cz` → Save, po ověření zapněte **Enforce HTTPS**.

## 4. Stimuly

Přiložené obrázky jsou originály z pretestu (cca 1,1 MB). **Nahraďte je svými finálními (opravenými a zkomprimovanými) verzemi** se stejnými názvy. Pokud jsou ve formátu `.webp` nebo `.jpg`, změňte v `experiment.js`:

```js
const STIMULUS_EXT = "png";   // např. "webp"
```

Každý respondent načte jen svůj jeden obrázek (už na úvodní obrazovce), takže zbytek dotazníku je rychlý.

## 5. Testování

- `…/?test=1` – projdete celý dotazník, **nic se neukládá** a nečerpá se podmínka; vpravo dole je štítek „TESTOVACÍ REŽIM“.
- `…/?test=1&stim=B_N` – konkrétní stimul (A_O, A_C, A_N, B_O, B_C, B_N).
- Ostrý test: otevřete odkaz bez parametrů v anonymním okně, vyplňte, a ověřte, že se ve složce objevil soubor `.csv`. Tyto testovací záznamy potom smažte, nebo změňte verzi (viz níže).

## 6. Změny a verze

Při jakékoli změně textů, stimulů nebo logiky změňte v `experiment.js`:

```js
const STUDY_VERSION = "pilot-2026-12-10-v1";
```

Verze se zapisuje do každého řádku dat a validátor podle ní oddělí staré záznamy. GitHub Pages se aktualizuje do ~10 minut; testujte v anonymním okně.

## 7. Jak dotazník funguje

- Pořadí stránek: Úvod → sociodemografie a politika → test osobnosti → instrukce → příspěvek + Q1–Q4 → Q5 cíl dotazníku → stejný příspěvek + Q6–Q7 → uložení → debrief.
- Nic se nerandomizuje kromě stimulu. DataPipe přiděluje podmínky postupně 0,1,2,3,4,5,0,1,…, takže skupiny jsou vyvážené.
- Bez tlačítka Zpět; tlačítko Zpět v prohlížeči respondenta nevrátí (zobrazí upozornění).
- Všechny otázky povinné: při chybějící odpovědi se otázka zvýrazní a stránka na ni sjede.
- Tvary podle pohlaví (narazil/narazila, chaotický/chaotická…) se přizpůsobí po první stránce.
- Posuvník 0–100 nemá výchozí polohu – jezdec se objeví až po kliknutí/posunu.
- Příspěvek jde klepnutím zvětšit na celou obrazovku.
- Obnovení stránky: respondent dostane stejný stimul a stejné ID (nečerpá novou podmínku), ale začne od začátku; zapisuje se `reload_count`. Záznam se po uložení smaže, jinak vyprší za 24 h.
- Uložení proběhne po poslední otázce; během ukládání se zobrazí „Ukládání odpovědí…“, potom debrief. Pokud se uložení nepovede, zobrazí se chyba s kontaktním e-mailem.

## 8. Kontrola dat

Stáhněte data z DataPipe/Disku (zip nebo složku) a spusťte:

```
python3 validate_data.py stazena_data.zip --version pilot-2026-12-10-v1
```

Vypíše počet platných respondentů, rozložení do 6 podmínek a případné problémy a uloží `data_wide.csv` (jeden řádek = jeden respondent) pro SPSS/R/Excel.
